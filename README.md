# 「AI呷飽沒」台灣小吃百科

這是 podcast「AI呷飽沒」的公開台灣小吃百科。頁面由儲存在 `content/` 的 Markdown 與 JSON 產生，建置後輸出完整靜態 HTML，不依賴 JavaScript 載入正文。

正式網址是 `https://agrimoisture.github.io`。推到 `main` 後，`.github/workflows/pages.yml` 會建置並部署到 GitHub Pages。

## 本機建置

```bash
npm install
npm run build
npm run verify
```

`site.config.json` 的 `siteUrl` 是全站唯一的正式網址設定。canonical、Open Graph、JSON-LD、`robots.txt` 與 `sitemap.xml` 都讀這個值。也可以用環境變數 `SITE_URL` 覆寫。不要填 `example.com` 這類佔位網域。

目前的正式來源寫在 `site.config.json` 的 `siteUrl`，值是 `https://agrimoisture.github.io`。若網址還沒確定，先保持空白；這時頁面仍可建置，canonical 使用站內路徑，不會寫入假網域。網址確定後，把 `siteUrl` 改成已發布的 https 來源，再重新建置，sitemap 與 canonical 才會變成絕對網址。

本機預覽若要讓 canonical 指向本機：

```bash
SITE_URL_ALLOW_LOCAL=1 npm run build
SITE_URL_ALLOW_LOCAL=1 npx astro preview --host 127.0.0.1 --port 4321
```

建置結果在 `dist/`，可直接放到任何靜態主機。

## 新增一集

1. 在 `content/episodes.json` 的 `episodes` 陣列新增一筆，欄位與既有集數相同：`episode`、`dish`、`title`、`release_date`、`description`、`soundon_url`、`youtube_url`、`dish_page`。
2. 若該菜還沒有百科頁，`dish_page` 填 `null`。
3. 更新 `count` 與 `as_of`。
4. 執行 `npm run build` 與 `npm run verify`。

單集網址是 `/episodes/ep-01/` 這種兩位數格式。

## 新增一道百科

一道菜播完五集後再做百科頁。

1. 新增 `content/dishes/<slug>.md`。開頭 YAML 需包含 `title`、`slug`、`aliases`、`episodes`、`description`、`updated`。正文依現有百科頁的結構撰寫：定義與別名、關鍵事實、問題式小標、常見誤解、相關集數、參考文獻。
2. 內文出處寫成 `[1]`、`[2]`，並依出現順序排列。網站會把編號連到同頁參考文獻。參考文獻中的網址會變成可點連結。推論請保留 `【推論】`。
3. 「相關集數」每行以 `EP` 加集數開頭，例如 `- EP1 滷肉飯｜……（2026-10-12）`。建置時會連到對應單集頁。
4. 在 `content/site.json` 的 `encyclopedia_dishes` 新增一筆。`episodes` 若寫 `[1, 5]`，代表第 1 集到第 5 集的範圍。
5. 把封面圖放到 `content/images/<slug>.jpg`，並在該筆資料填 `image`。
6. 若有對應主題，在主題頁 `related_dishes` 與百科頁「相關主題」互相連結。內部連結使用結尾斜線，例如 `/topics/rice-varieties/`。
7. 執行 `npm run build` 與 `npm run verify`。

## 作物頁

作物資料在 `content/crops.json`，由研究資料庫匯出。建置時產生 `/crops/` 與每一項作物頁，並在百科頁加上「用到的作物」。英文作物譯文在 `content/en/crops.json`。

## 英文版

英文版在 `/en/`，涵蓋首頁、百科頁、集數總覽與作物頁。百科譯文在 `content/en/dishes/`。有對應頁的中英文網址會互相加上 hreflang，並寫入 sitemap。

## 新增主題頁

1. 新增 `content/topics/<slug>.md`。
2. 在 `content/site.json` 的 `topic_pages` 新增一筆。
3. 重新建置並驗證。

## 內容規則

- 不要改寫已查核的百科正文來「美化」句子。更正請改 Markdown 原文。
- 頁尾會自動放上 `site.json` 的 `ai_disclosure`、`health_note` 與 `correction_contact`。
- 來源稿若把酸菜主題寫成 `/topics/pickled-mustard-greens/`，但目前沒有這個主題頁，建置時會改連到現有的 `/dishes/pickled-mustard-greens/`，畫面文字維持原文。

## IndexNow

金鑰在 `site.config.json` 的 `indexNowKey`，網站根目錄會提供 `/<key>.txt`。正式網址確定後，可用 IndexNow 通知搜尋引擎更新。將下列網址中的主機換成正式網域：

```bash
curl "https://api.indexnow.org/indexnow?url=https://你的正式網域/&key=fe2c8d505da266e6647227f030a9a75d"
```

## 驗證

`npm run verify` 會檢查：

- 每個內部連結與引用錨點都能對到產出的 HTML
- 百科與主題正文、集數說明出現在原始 HTML
- 每頁有 title、description、canonical、唯一 title 與 description、Open Graph、一個 H1
- `robots.txt` 允許爬取，`sitemap.xml` 含 lastmod
- 首頁有 Google Search Console 驗證 meta，根目錄提供 `googlec6949609bd9d5799.html`
- 作物頁、英文頁、hreflang，以及 sitemap 中的作物與英文網址
