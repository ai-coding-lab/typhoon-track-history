// Typhoon Track History Visualization
// Using Leaflet.js for map and D3.js for path rendering

class TyphoonVisualizer {
    constructor() {
        this.map = null;
        this.svg = null;
        this.g = null;
        this.typhoons = [];
        this.filteredTyphoons = [];
        this.isPlaying = false;
        this.animationTimer = null;
        this.currentAnimationYear = 1995;

        // Filter state
        this.filters = {
            yearStart: 1995,
            yearEnd: new Date().getFullYear(),
            month: 0, // 0 = all
            landfallOnly: false
        };

        this.init();
    }

    async init() {
        this.initMap();
        this.initControls();
        await this.loadData();
        this.hideLoading();
    }

    initMap() {
        // Initialize Leaflet map centered on Western Pacific
        this.map = L.map('map', {
            center: [25, 135],
            zoom: 4,
            minZoom: 3,
            maxZoom: 10,
            zoomControl: true
        });

        // Add OpenStreetMap tiles (will be inverted by CSS for dark theme)
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors | Data: IBTrACS/NOAA'
        }).addTo(this.map);

        // Initialize D3 SVG overlay
        this.initSvgOverlay();

        // Update paths on map move/zoom
        this.map.on('moveend', () => this.updatePaths());
        this.map.on('zoomend', () => this.updatePaths());
    }

    initSvgOverlay() {
        // Create SVG overlay for D3
        const overlayPane = this.map.getPanes().overlayPane;
        this.svg = d3.select(overlayPane).append('svg')
            .attr('class', 'typhoon-overlay');

        this.g = this.svg.append('g').attr('class', 'leaflet-zoom-hide');
    }

    initControls() {
        // Populate year dropdowns
        const currentYear = new Date().getFullYear();
        const yearStart = document.getElementById('yearStart');
        const yearEnd = document.getElementById('yearEnd');

        for (let year = 1995; year <= currentYear; year++) {
            yearStart.appendChild(new Option(year, year));
            yearEnd.appendChild(new Option(year, year));
        }
        yearEnd.value = currentYear;

        // Update year slider
        const yearSlider = document.getElementById('yearSlider');
        yearSlider.max = currentYear;

        // Year filter events
        yearStart.addEventListener('change', () => {
            this.filters.yearStart = parseInt(yearStart.value);
            this.applyFilters();
        });

        yearEnd.addEventListener('change', () => {
            this.filters.yearEnd = parseInt(yearEnd.value);
            this.applyFilters();
        });

        // Month filter events
        const monthButtons = document.querySelectorAll('#monthFilter button');
        monthButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                monthButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.filters.month = parseInt(btn.dataset.month);
                this.applyFilters();
            });
        });

        // Landfall filter
        document.getElementById('landfallOnly').addEventListener('change', (e) => {
            this.filters.landfallOnly = e.target.checked;
            this.applyFilters();
        });

        // Animation controls
        document.getElementById('playBtn').addEventListener('click', () => this.toggleAnimation());
        document.getElementById('yearSlider').addEventListener('input', (e) => {
            this.currentAnimationYear = parseInt(e.target.value);
            document.getElementById('currentYear').textContent = this.currentAnimationYear;
            this.showYearTyphoons(this.currentAnimationYear);
        });
    }

    async loadData() {
        try {
            const response = await fetch('/api/typhoons');
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            this.typhoons = await response.json();
            document.getElementById('typhoonCount').textContent = this.typhoons.length;

            this.applyFilters();
        } catch (error) {
            console.error('Failed to load typhoon data:', error);
            alert('データの読み込みに失敗しました。サーバーが起動しているか確認してください。');
        }
    }

    applyFilters() {
        this.filteredTyphoons = this.typhoons.filter(t => {
            // Year filter
            if (t.season < this.filters.yearStart || t.season > this.filters.yearEnd) {
                return false;
            }

            // Month filter
            if (this.filters.month !== 0 && t.month !== this.filters.month) {
                return false;
            }

            // Landfall filter
            if (this.filters.landfallOnly && !t.nearJapan) {
                return false;
            }

            return true;
        });

        document.getElementById('displayedCount').textContent = this.filteredTyphoons.length;
        this.renderPaths();
    }

    renderPaths() {
        // Clear existing paths
        this.g.selectAll('path').remove();

        // Line generator
        const line = d3.line()
            .x(d => this.latLngToPoint(d).x)
            .y(d => this.latLngToPoint(d).y)
            .curve(d3.curveCardinal.tension(0.5));

        // Draw each typhoon track
        this.g.selectAll('path')
            .data(this.filteredTyphoons)
            .enter()
            .append('path')
            .attr('class', 'typhoon-path')
            .attr('d', d => line(d.track))
            .attr('stroke', d => this.getColorByIntensity(d.maxWind))
            .attr('stroke-width', d => this.getStrokeWidth(d.maxWind))
            .attr('stroke-opacity', 0.4)
            .on('mouseenter', (event, d) => this.showTyphoonInfo(d))
            .on('mouseleave', () => this.hideTyphoonInfo());

        this.updatePaths();
    }

    updatePaths() {
        // Update SVG dimensions and position
        const bounds = this.map.getBounds();
        const topLeft = this.map.latLngToLayerPoint(bounds.getNorthWest());
        const bottomRight = this.map.latLngToLayerPoint(bounds.getSouthEast());

        this.svg
            .attr('width', bottomRight.x - topLeft.x + 200)
            .attr('height', bottomRight.y - topLeft.y + 200)
            .style('left', (topLeft.x - 100) + 'px')
            .style('top', (topLeft.y - 100) + 'px');

        this.g.attr('transform', `translate(${-topLeft.x + 100},${-topLeft.y + 100})`);

        // Update path positions
        const line = d3.line()
            .x(d => this.latLngToPoint(d).x)
            .y(d => this.latLngToPoint(d).y)
            .curve(d3.curveCardinal.tension(0.5));

        this.g.selectAll('path')
            .attr('d', d => line(d.track));
    }

    latLngToPoint(point) {
        // Normalize longitude to -180 to 180 range
        let lon = point.lon;
        if (lon > 180) lon -= 360;
        if (lon < -180) lon += 360;

        const latlng = L.latLng(point.lat, lon);
        return this.map.latLngToLayerPoint(latlng);
    }

    getColorByIntensity(maxWind) {
        if (!maxWind) return '#3498db';
        if (maxWind < 34) return '#3498db';     // Tropical depression (blue)
        if (maxWind < 64) return '#2ecc71';     // Typhoon (green)
        if (maxWind < 85) return '#f39c12';     // Strong typhoon (orange)
        if (maxWind < 105) return '#e74c3c';    // Very strong typhoon (red)
        return '#9b59b6';                        // Violent typhoon (purple)
    }

    getStrokeWidth(maxWind) {
        if (!maxWind) return 1;
        if (maxWind < 34) return 1;
        if (maxWind < 64) return 1.5;
        if (maxWind < 85) return 2;
        if (maxWind < 105) return 2.5;
        return 3;
    }

    showTyphoonInfo(typhoon) {
        const info = document.getElementById('typhoonInfo');
        const name = document.getElementById('infoName');
        const details = document.getElementById('infoDetails');

        name.textContent = `${typhoon.name} (${typhoon.season})`;

        const windLabel = this.getIntensityLabel(typhoon.maxWind);

        details.innerHTML = `
            <div>最大風速: ${typhoon.maxWind ? typhoon.maxWind + ' kt' : '不明'}</div>
            <div>勢力: ${windLabel}</div>
            <div>最低気圧: ${typhoon.minPressure ? typhoon.minPressure + ' hPa' : '不明'}</div>
            <div>発生月: ${typhoon.month}月</div>
            <div>観測点数: ${typhoon.track.length}</div>
        `;

        info.classList.remove('hidden');
    }

    getIntensityLabel(maxWind) {
        if (!maxWind) return '不明';
        if (maxWind < 34) return '熱帯低気圧';
        if (maxWind < 64) return '台風';
        if (maxWind < 85) return '強い台風';
        if (maxWind < 105) return '非常に強い台風';
        return '猛烈な台風';
    }

    hideTyphoonInfo() {
        document.getElementById('typhoonInfo').classList.add('hidden');
    }

    toggleAnimation() {
        if (this.isPlaying) {
            this.stopAnimation();
        } else {
            this.startAnimation();
        }
    }

    startAnimation() {
        this.isPlaying = true;
        const playBtn = document.getElementById('playBtn');
        playBtn.textContent = '⏸ 停止';
        playBtn.classList.add('playing');

        const speedSlider = document.getElementById('speedSlider');
        const yearSlider = document.getElementById('yearSlider');

        const animate = () => {
            if (!this.isPlaying) return;

            this.showYearTyphoons(this.currentAnimationYear);
            document.getElementById('currentYear').textContent = this.currentAnimationYear;
            yearSlider.value = this.currentAnimationYear;

            this.currentAnimationYear++;
            if (this.currentAnimationYear > this.filters.yearEnd) {
                this.currentAnimationYear = this.filters.yearStart;
            }

            const speed = 11 - parseInt(speedSlider.value);
            this.animationTimer = setTimeout(animate, speed * 200);
        };

        this.currentAnimationYear = this.filters.yearStart;
        animate();
    }

    stopAnimation() {
        this.isPlaying = false;
        const playBtn = document.getElementById('playBtn');
        playBtn.textContent = '▶ 再生';
        playBtn.classList.remove('playing');

        if (this.animationTimer) {
            clearTimeout(this.animationTimer);
            this.animationTimer = null;
        }

        // Show all filtered typhoons again
        this.applyFilters();
    }

    showYearTyphoons(year) {
        // Update opacity based on year
        this.g.selectAll('path')
            .attr('stroke-opacity', d => {
                if (d.season === year) return 0.9;
                if (d.season < year) return 0.15;
                return 0.05;
            })
            .attr('stroke-width', d => {
                if (d.season === year) return this.getStrokeWidth(d.maxWind) * 1.5;
                return this.getStrokeWidth(d.maxWind) * 0.7;
            });
    }

    hideLoading() {
        document.getElementById('loading').classList.add('hidden');
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new TyphoonVisualizer();
});
