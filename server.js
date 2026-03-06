const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const { parse } = require('csv-parse');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

// IBTrACS CSV URL for Western Pacific basin
const IBTRACS_WP_URL = 'https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.WP.list.v04r01.csv';

// Cache settings
const CACHE_DIR = path.join(__dirname, 'data');
const CACHE_FILE = path.join(CACHE_DIR, 'typhoons.json');
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000; // 24 hours

app.use(cors());
app.use(express.static('src'));

// Serve static files
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'src', 'index.html'));
});

// API endpoint for typhoon data
app.get('/api/typhoons', async (req, res) => {
    try {
        // Check cache first
        if (fs.existsSync(CACHE_FILE)) {
            const stats = fs.statSync(CACHE_FILE);
            const age = Date.now() - stats.mtimeMs;
            if (age < CACHE_MAX_AGE) {
                console.log('Serving from cache');
                const data = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
                return res.json(data);
            }
        }

        console.log('Fetching fresh data from IBTrACS...');
        const data = await fetchAndParseIBTrACS();

        // Ensure cache directory exists
        if (!fs.existsSync(CACHE_DIR)) {
            fs.mkdirSync(CACHE_DIR, { recursive: true });
        }

        // Save to cache
        fs.writeFileSync(CACHE_FILE, JSON.stringify(data));
        console.log(`Cached ${data.length} typhoons`);

        res.json(data);
    } catch (error) {
        console.error('Error fetching typhoon data:', error);
        res.status(500).json({ error: 'Failed to fetch typhoon data' });
    }
});

// Fetch and parse IBTrACS CSV data
async function fetchAndParseIBTrACS() {
    const response = await fetch(IBTRACS_WP_URL);
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const csvText = await response.text();
    const records = await parseCSV(csvText);

    // Filter for 1995 onwards and organize by storm
    const typhoons = organizeTyphoonData(records);

    return typhoons;
}

// Parse CSV text
function parseCSV(csvText) {
    return new Promise((resolve, reject) => {
        // Remove the second line (units description row)
        const lines = csvText.split('\n');
        const cleanedCsv = [lines[0], ...lines.slice(2)].join('\n');

        const records = [];
        const parser = parse(cleanedCsv, {
            columns: true,
            skip_empty_lines: true,
            relax_column_count: true,
            skip_records_with_error: true
        });

        parser.on('readable', () => {
            let record;
            while ((record = parser.read()) !== null) {
                records.push(record);
            }
        });

        parser.on('error', (err) => {
            console.error('CSV parse error:', err.message);
        });

        parser.on('end', () => {
            resolve(records);
        });
    });
}

// Organize raw records into typhoon objects
function organizeTyphoonData(records) {
    const typhoonMap = new Map();

    for (const record of records) {
        const sid = record.SID;
        const year = parseInt(record.SEASON);

        // Filter: 1995 onwards, Western Pacific
        if (!sid || year < 1995 || isNaN(year)) continue;

        const lat = parseFloat(record.LAT);
        const lon = parseFloat(record.LON);
        const wind = parseFloat(record.WMO_WIND) || parseFloat(record.USA_WIND) || null;
        const pressure = parseFloat(record.WMO_PRES) || parseFloat(record.USA_PRES) || null;
        const isoTime = record.ISO_TIME;

        // Skip invalid coordinates
        if (isNaN(lat) || isNaN(lon)) continue;

        if (!typhoonMap.has(sid)) {
            typhoonMap.set(sid, {
                id: sid,
                name: record.NAME || 'UNNAMED',
                season: year,
                basin: record.BASIN,
                track: [],
                maxWind: null,
                minPressure: null,
                landfall: false
            });
        }

        const typhoon = typhoonMap.get(sid);

        typhoon.track.push({
            time: isoTime,
            lat,
            lon,
            wind,
            pressure,
            nature: record.NATURE
        });

        // Update max wind
        if (wind && (!typhoon.maxWind || wind > typhoon.maxWind)) {
            typhoon.maxWind = wind;
        }

        // Update min pressure
        if (pressure && (!typhoon.minPressure || pressure < typhoon.minPressure)) {
            typhoon.minPressure = pressure;
        }

        // Check for landfall (simplified: crossed into Japan area)
        if (lat >= 24 && lat <= 46 && lon >= 122 && lon <= 146) {
            if (record.LANDFALL === '1' || record.LANDFALL === 'L') {
                typhoon.landfall = true;
            }
            // Approximate landfall detection for Japan region
            if (lat >= 30 && lat <= 46 && lon >= 128 && lon <= 146) {
                typhoon.nearJapan = true;
            }
        }
    }

    // Convert to array and sort by time
    const typhoons = Array.from(typhoonMap.values());

    // Sort each track by time
    for (const typhoon of typhoons) {
        typhoon.track.sort((a, b) => new Date(a.time) - new Date(b.time));

        // Extract month from first track point
        if (typhoon.track.length > 0) {
            const firstTime = new Date(typhoon.track[0].time);
            typhoon.month = firstTime.getMonth() + 1;
        }
    }

    // Sort typhoons by season and then by start time
    typhoons.sort((a, b) => {
        if (a.season !== b.season) return a.season - b.season;
        if (a.track.length && b.track.length) {
            return new Date(a.track[0].time) - new Date(b.track[0].time);
        }
        return 0;
    });

    console.log(`Processed ${typhoons.length} typhoons from 1995 onwards`);

    return typhoons;
}

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
    console.log(`Typhoon Track History server running on port ${PORT}`);
    console.log(`Access at: http://localhost:${PORT}`);
});
