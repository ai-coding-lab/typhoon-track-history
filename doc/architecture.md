# アーキテクチャドキュメント

## ディレクトリ構成

```
typhoon-track-history/
├── PROMPT.md              # 要求仕様
├── README.md              # プロジェクト概要
├── CONVERSATION.md        # 対話ログ
├── Dockerfile             # コンテナイメージ定義
├── docker-compose.yml     # コンテナ実行設定
├── package.json           # Node.js依存関係
├── server.js              # バックエンドサーバー
├── .gitignore             # Git除外設定
├── doc/                   # ドキュメント
│   └── architecture.md    # このファイル
├── data/                  # キャッシュデータ（gitignore）
│   └── typhoons.json      # 台風データキャッシュ
└── src/                   # フロントエンド
    ├── index.html         # メインページ
    ├── styles.css         # スタイルシート
    ├── app.js             # アプリケーションロジック
    └── summary.html       # プロンプト要約ページ
```

## 使用ライブラリ一覧

| ライブラリ | バージョン | 用途 |
|-----------|-----------|------|
| express | ^4.18.2 | Webサーバーフレームワーク |
| cors | ^2.8.5 | CORS対応 |
| node-fetch | ^2.7.0 | HTTPクライアント |
| csv-parse | ^5.5.3 | CSVパーサー |
| Leaflet.js | 1.9.4 | 地図表示（CDN） |
| D3.js | 7.8.5 | データ可視化（CDN） |

## コンテナレベルのデータフロー

```mermaid
graph LR
    subgraph Browser
        A[index.html]
    end

    subgraph Docker Container
        B[Express Server<br/>:3000]
        C[Static Files<br/>/src]
        D[Cache<br/>/data]
    end

    subgraph External
        E[IBTrACS API<br/>NOAA]
    end

    A -->|HTTP :8888| B
    B -->|Serve| C
    B -->|Fetch CSV| E
    B -->|Read/Write| D
```

## モジュールレベルのデータフロー

```mermaid
graph TB
    subgraph Frontend
        A[app.js<br/>TyphoonVisualizer]
        B[Leaflet Map]
        C[D3 SVG Overlay]
        D[Control Panel]
    end

    subgraph Backend
        E[server.js]
        F[CSV Parser]
        G[Data Cache]
    end

    subgraph External
        H[IBTrACS CSV]
    end

    A -->|initMap| B
    A -->|initSvgOverlay| C
    A -->|initControls| D
    A -->|fetch /api/typhoons| E
    E -->|fetchAndParseIBTrACS| F
    F -->|HTTP GET| H
    E -->|read/write| G
    E -->|JSON response| A
    A -->|renderPaths| C
```

## 状態遷移図

```mermaid
stateDiagram-v2
    [*] --> Loading: 初期化
    Loading --> Ready: データ読み込み完了
    Loading --> Error: 読み込み失敗

    Ready --> Filtering: フィルター変更
    Filtering --> Ready: 再描画完了

    Ready --> Animating: 再生ボタン
    Animating --> Ready: 停止ボタン
    Animating --> Animating: 年更新

    Ready --> Hovering: 進路にホバー
    Hovering --> Ready: マウスアウト
```

## データ構造

### 台風オブジェクト

```javascript
{
    id: "WP012019",           // Storm ID
    name: "FAXAI",            // Storm name
    season: 2019,             // Year
    month: 9,                 // Month of formation
    basin: "WP",              // Basin (Western Pacific)
    maxWind: 95,              // Maximum wind speed (kt)
    minPressure: 955,         // Minimum pressure (hPa)
    nearJapan: true,          // Approached Japan
    track: [                  // Track points
        {
            time: "2019-09-05T00:00:00Z",
            lat: 24.5,
            lon: 143.2,
            wind: 65,
            pressure: 985,
            nature: "TS"
        },
        // ...
    ]
}
```

### 勢力カテゴリ

| 最大風速 (kt) | 分類 | 色 |
|--------------|------|-----|
| < 34 | 熱帯低気圧 | 青 (#3498db) |
| 34-63 | 台風 | 緑 (#2ecc71) |
| 64-84 | 強い台風 | オレンジ (#f39c12) |
| 85-104 | 非常に強い台風 | 赤 (#e74c3c) |
| ≥ 105 | 猛烈な台風 | 紫 (#9b59b6) |
