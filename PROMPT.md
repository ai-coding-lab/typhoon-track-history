# 要求仕様: 台風進路履歴可視化

## 概要

過去数十年間の台風進路データを重ね合わせ、日本に接近・上陸した台風のパターンを可視化するWebアプリを作成

## 目的

- 台風の典型的な進路パターンを視覚化
- 地域別の台風リスクを直感的に把握
- 気候変動による進路変化の傾向を観察

## 機能要件

### 必須機能

1. 地図表示
   - 日本周辺〜西太平洋の地図
   - ズーム・パン操作
   - 日本列島の都道府県境界表示

2. 台風進路表示
   - 各台風の進路を線で表示
   - 勢力に応じた線の太さまたは色
   - 複数年の進路を重ね合わせ（スパゲッティ図）

3. フィルター機能
   - 年代別フィルター（1950年代〜現在）
   - 月別フィルター（7月、8月、9月等）
   - 上陸台風のみ表示

4. アニメーション再生
   - 年ごとの台風を時系列でアニメーション
   - 再生/一時停止/スピード調整

### あれば嬉しい機能

1. 台風の強度カテゴリ別表示
2. 被害額・死者数との関連表示
3. 特定の台風をハイライト（伊勢湾台風、令和元年台風19号等）
4. ヒートマップ表示（台風通過頻度）
5. 気圧データの表示

## 非機能要件

- 対応ブラウザ: Chrome最新版
- レスポンシブ対応（縦長画面 9:16 を考慮）
- ホスト側の8888番ポートで接続

## 技術指定

### フロントエンド

- HTML / CSS / JavaScript
- 地図ライブラリ: Leaflet.js
- 可視化: D3.js（進路線のオーバーレイ）

### データソース

- 気象庁 台風位置表
  - https://www.jma.go.jp/jma/jma-eng/jma-center/rsmc-hp-pub-eg/besttrack.html
  - Best Track Data（テキスト形式）
- Digital Typhoon（国立情報学研究所）
  - http://agora.ex.nii.ac.jp/digital-typhoon/
- IBTrACS (International Best Track Archive)
  - https://www.ncei.noaa.gov/products/international-best-track-archive

### データ形式

Best Track形式の例:
```
66666 9119 MIREILLE
50820 006 0 120N 1423E 1004
50821 000 0 122N 1399E 1002
```

## UI/UXガイドライン

- ダークテーマ（台風進路が映える）
- 進路線は半透明で重なりを表現
- 強い台風ほど暖色（黄→オレンジ→赤）
- 弱い台風は寒色（青→水色）
- 日本列島は見やすいコントラストで

## 参考

- 気象庁台風情報: https://www.jma.go.jp/bosai/map.html#contents=typhoon
- Digital Typhoon: http://agora.ex.nii.ac.jp/digital-typhoon/
- IBTrACS: https://www.ncei.noaa.gov/products/international-best-track-archive
- Leaflet: https://leafletjs.com/
