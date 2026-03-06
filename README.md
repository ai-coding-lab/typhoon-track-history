# Typhoon Track History

過去30年間の台風進路データを重ね合わせて可視化するWebアプリケーション。

## 概要

西太平洋で発生した台風の進路を地図上に描画し、スパゲッティ図として表示します。年代・月・日本接近の有無でフィルタリングでき、アニメーション再生も可能です。

## 機能

- **地図表示**: Leaflet.js による日本周辺〜西太平洋の地図
- **進路表示**: D3.js による台風進路のオーバーレイ（勢力に応じた色分け）
- **フィルター**: 年代別、月別、日本接近台風のみ
- **アニメーション**: 年ごとの台風を時系列で再生
- **レスポンシブ**: 縦長画面（9:16）対応

## クイックスタート

```bash
# Docker Compose で起動
docker compose up --build

# ブラウザでアクセス
open http://localhost:8888
```

## データソース

- **IBTrACS** (International Best Track Archive for Climate Stewardship)
- NOAA National Centers for Environmental Information
- https://www.ncei.noaa.gov/products/international-best-track-archive

## 技術スタック

- **フロントエンド**: HTML / CSS / JavaScript
- **地図**: Leaflet.js
- **可視化**: D3.js
- **バックエンド**: Node.js / Express
- **コンテナ**: Docker

## ライセンス

MIT License
