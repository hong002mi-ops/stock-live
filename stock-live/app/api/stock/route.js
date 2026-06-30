// app/api/stock/route.js
// 即時資料整合層：在伺服器端呼叫各家 API，回傳統一格式給前端。
// 金鑰只存在伺服器，不會外洩到瀏覽器。

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UA = { "User-Agent": "Mozilla/5.0 (research-dashboard)" };

/* 判斷是台股還是美股 */
function classify(raw) {
  const q = raw.trim().toUpperCase();
  // 純數字 或 .TW / .TWO → 台股
  if (/^\d{4,6}(\.TWO?)?$/.test(q)) {
    const id = q.replace(/\.TWO?$/, "");
    return { market: "TW", id, yahoo: `${id}.TW` };
  }
  return { market: "US", id: q, yahoo: q };
}

/* ── Yahoo 走勢圖（免金鑰，美股＋台股都可）：取得即時價、漲跌、近一年走勢 ── */
async function yahooChart(yahooSymbol) {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooSymbol
    )}?range=1y&interval=1mo`;
    const r = await fetch(url, { headers: UA, cache: "no-store" });
    if (!r.ok) return null;
    const j = await r.json();
    const res = j?.chart?.result?.[0];
    if (!res) return null;
    const meta = res.meta || {};
    const ts = res.timestamp || [];
    const closes = res.indicators?.quote?.[0]?.close || [];
    const history = ts
      .map((t, i) => {
        const c = closes[i];
        if (c == null) return null;
        const d = new Date(t * 1000);
        return { t: `${d.getFullYear()}/${d.getMonth() + 1}`, p: Math.round(c * 100) / 100 };
      })
      .filter(Boolean);
    const price = meta.regularMarketPrice ?? history.at(-1)?.p ?? null;
    const prev = meta.chartPreviousClose ?? meta.previousClose ?? null;
    const changePct = price && prev ? Math.round(((price - prev) / prev) * 10000) / 100 : null;
    return {
      price,
      changePct,
      currency: meta.currency || null,
      exchange: meta.exchangeName || null,
      history,
    };
  } catch {
    return null;
  }
}

/* ── Finnhub（美股基本面 + 新聞）──────────────────────────── */
async function finnhubUS(symbol) {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) return { available: false, reason: "未設定 FINNHUB_API_KEY" };
  const base = "https://finnhub.io/api/v1";
  try {
    const [profile, metric, news] = await Promise.all([
      fetch(`${base}/stock/profile2?symbol=${symbol}&token=${key}`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
      fetch(`${base}/stock/metric?symbol=${symbol}&metric=all&token=${key}`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
      fetch(`${base}/company-news?symbol=${symbol}&from=${ago(30)}&to=${today()}&token=${key}`, { cache: "no-store" }).then((r) => r.json()).catch(() => []),
    ]);
    const m = metric?.metric || {};
    return {
      available: !!profile?.name,
      name: profile?.name || null,
      exchange: profile?.exchange || null,
      industry: profile?.finnhubIndustry || null,
      marketCap: profile?.marketCapitalization ? `$${(profile.marketCapitalization / 1000).toFixed(2)}B` : null,
      pe: round(m.peBasicExclExtraTTM ?? m.peTTM),
      eps: round(m.epsBasicExclExtraItemsTTM ?? m.epsInclExtraItemsTTM),
      roe: round(m.roeTTM),
      grossMargin: round(m.grossMarginTTM),
      netMargin: round(m.netProfitMarginTTM),
      news: Array.isArray(news)
        ? news.slice(0, 8).map((n) => ({
            title: n.headline,
            date: new Date(n.datetime * 1000).toISOString().slice(0, 10),
            src: n.source,
            url: n.url,
            sentiment: guessSentiment(n.headline + " " + (n.summary || "")),
          }))
        : [],
    };
  } catch {
    return { available: false, reason: "Finnhub 連線失敗" };
  }
}

/* ── FinMind（台股基本面 + 新聞）─────────────────────────── */
async function finmindTW(id) {
  const token = process.env.FINMIND_TOKEN;
  if (!token) return { available: false, reason: "未設定 FINMIND_TOKEN" };
  const base = "https://api.finmindtrade.com/api/v4/data";
  const q = (dataset, extra = "") => `${base}?dataset=${dataset}&data_id=${id}${extra}&token=${token}`;
  try {
    const [info, per, news] = await Promise.all([
      fetch(q("TaiwanStockInfo"), { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
      fetch(q("TaiwanStockPER", `&start_date=${ago(10)}`), { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
      fetch(q("TaiwanStockNews", `&start_date=${ago(14)}`), { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
    ]);
    const infoRow = info?.data?.find((d) => d.stock_id === id) || info?.data?.[0] || {};
    const perRows = per?.data || [];
    const lastPer = perRows.at(-1) || {};
    const newsRows = (news?.data || []).slice(-8).reverse();
    return {
      available: !!infoRow.stock_name,
      name: infoRow.stock_name ? `${infoRow.stock_name} ${id}` : null,
      industry: infoRow.industry_category || null,
      pe: round(lastPer.PER),
      pb: round(lastPer.PBR),
      dividendYield: round(lastPer.dividend_yield),
      news: newsRows.map((n) => ({
        title: n.title,
        date: n.date,
        src: n.source || "FinMind",
        url: n.link,
        sentiment: guessSentiment(n.title),
      })),
    };
  } catch {
    return { available: false, reason: "FinMind 連線失敗" };
  }
}

/* ── 規則式評分（用真實指標算，非 AI；AI 報告請看 /api/ai）── */
function ruleScores({ pe, roe, grossMargin, changePct }) {
  const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));
  const valuation = pe == null ? 50 : clamp(100 - (pe - 15) * 1.8);
  const profit = grossMargin == null ? 50 : clamp(grossMargin * 1.3);
  const moat = roe == null ? 50 : clamp(roe * 2.2);
  const sentiment = changePct == null ? 50 : clamp(50 + changePct * 4);
  const overall = clamp((valuation + profit + moat + sentiment) / 4);
  return { valuation, profit, moat, sentiment, overall };
}

/* ── 小工具 ── */
function today() { return new Date().toISOString().slice(0, 10); }
function ago(days) { return new Date(Date.now() - days * 864e5).toISOString().slice(0, 10); }
function round(v) { return v == null || isNaN(v) ? null : Math.round(v * 100) / 100; }
function guessSentiment(text = "") {
  const t = text.toLowerCase();
  const pos = ["成長", "創高", "看好", "上修", "獲利", "beat", "surge", "record", "growth", "up", "rise"];
  const neg = ["下滑", "衰退", "虧損", "看淡", "下修", "裁員", "miss", "fall", "drop", "cut", "lawsuit", "risk"];
  let s = 0;
  pos.forEach((w) => t.includes(w) && s++);
  neg.forEach((w) => t.includes(w) && s--);
  return s > 0 ? "正面" : s < 0 ? "負面" : "中性";
}

/* ── 主處理 ── */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get("symbol");
  if (!symbol) return Response.json({ error: "請提供 symbol" }, { status: 400 });

  const { market, id, yahoo } = classify(symbol);
  const notes = [];

  const chart = await yahooChart(yahoo);
  if (!chart || chart.price == null) {
    return Response.json(
      { error: "找不到符合的股票，請確認股票代碼或公司名稱是否正確。" },
      { status: 404 }
    );
  }

  const fund = market === "TW" ? await finmindTW(id) : await finnhubUS(id);
  if (!fund.available) notes.push(`基本面資料暫時無法取得（${fund.reason || "來源未回傳"}）`);

  const merged = {
    symbol: yahoo,
    market,
    name: fund.name || yahoo,
    exchange: fund.exchange || chart.exchange,
    industry: fund.industry || null,
    currency: chart.currency,
    price: chart.price,
    changePct: chart.changePct,
    marketCap: fund.marketCap || null,
    pe: fund.pe ?? null,
    pb: fund.pb ?? null,
    eps: fund.eps ?? null,
    roe: fund.roe ?? null,
    grossMargin: fund.grossMargin ?? null,
    dividendYield: fund.dividendYield ?? null,
    priceHistory: chart.history,
    news: fund.news && fund.news.length ? fund.news : null,
  };
  if (!merged.news) notes.push("新聞資料暫時無法取得");

  merged.scores = ruleScores(merged);
  merged.notes = notes;
  merged.updatedAt = new Date().toISOString();

  return Response.json(merged);
}
