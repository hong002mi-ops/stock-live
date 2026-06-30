# AI Stock Research Dashboard（即時版）

一個會抓**真實即時股價**的股票研究儀表板。美股與台股都支援，金鑰只放在伺服器端、不外洩。

> ⚠️ 重要：這份程式**無法在 Claude 的預覽環境執行**（那裡會擋外部 API）。請依下面步驟，在你**自己的環境**（本機或 Vercel）執行。

---

## 它會做什麼

| 功能 | 美股（NVDA/AAPL/TSLA…） | 台股（2330、2454…） |
|---|---|---|
| 即時股價 + 漲跌 | ✅ Yahoo | ✅ Yahoo |
| 近一年走勢圖 | ✅ Yahoo | ✅ Yahoo |
| 公司名稱 / 產業 / 市值 | ✅ Finnhub | ✅ FinMind |
| 本益比 / EPS / ROE | ✅ Finnhub | ✅ FinMind（PER／PBR／殖利率） |
| 最新新聞 + 情緒 | ✅ Finnhub | ✅ FinMind |
| AI 研究報告 | ✅（選用，需 Anthropic 金鑰） | ✅（同左） |

任何單一資料抓不到時，會顯示「資料暫時無法取得」並繼續顯示其他內容，**系統不會整個失敗**。

---

## 為什麼要兩個來源？

免費 API 各有守備範圍：**Finnhub 美股最完整、但免費方案幾乎不含台股**；台股要靠台灣本土的 **FinMind**。所以系統會自動依代碼判斷走哪個來源（純數字＝台股，其餘＝美股）。

---

## 安裝與執行（本機）

需要先安裝 Node.js 18+。

```bash
# 1. 進到資料夾
cd stock-live

# 2. 安裝套件
npm install

# 3. 設定金鑰：複製範例檔
cp .env.local.example .env.local
#   然後打開 .env.local，填入你的金鑰（見下方「如何取得金鑰」）

# 4. 啟動
npm run dev
#   打開瀏覽器 http://localhost:3000
```

## 部署到 Vercel（免費、推薦）

1. 把這個資料夾上傳到一個 GitHub repo。
2. 到 [vercel.com](https://vercel.com) → New Project → 匯入該 repo。
3. 在 **Settings → Environment Variables** 填入：
   `FINNHUB_API_KEY`、`FINMIND_TOKEN`、（選用）`ANTHROPIC_API_KEY`。
4. Deploy，完成後就有一個公開網址可用。

---

## 如何取得金鑰（都免費）

| 金鑰 | 申請網址 | 免費額度 |
|---|---|---|
| `FINNHUB_API_KEY` | https://finnhub.io/register | 約 60 次/分鐘 |
| `FINMIND_TOKEN` | https://finmindtrade.com/ | 約 300 次/小時 |
| `ANTHROPIC_API_KEY`（選用） | https://console.anthropic.com/ | 依用量計費 |

---

## 已知限制（誠實說明）

- **免費 API 不保證即時到秒**：報價可能延遲數分鐘，且有每分鐘/每小時呼叫上限。
- **台股深度財報（多年營收/淨利趨勢）**未內建：FinMind 有 `TaiwanStockFinancialStatements` 資料集，可自行擴充 `app/api/stock/route.js` 接上。
- **新聞情緒**目前是關鍵字簡易判斷，非專業 NLP；要更準可改接 Finnhub 的 news-sentiment（付費）或 LLM。
- Yahoo 的非官方端點偶爾會調整，若走勢圖失效多為此因，通常換 `query1`/`query2` 網域即可。

---

## 檔案結構

```
stock-live/
├─ app/
│  ├─ layout.jsx          根版型（含 Tailwind CDN）
│  ├─ page.jsx            前端儀表板（呼叫 /api/stock）
│  └─ api/
│     ├─ stock/route.js   即時資料整合（Yahoo + Finnhub + FinMind）
│     └─ ai/route.js      （選用）LLM 生成研究報告
├─ .env.local.example     金鑰範例
├─ package.json
└─ README.md
```

---

本專案內容僅作研究與資訊整理參考，**不構成任何投資建議**。投資有風險，請自行判斷並諮詢專業人士。
