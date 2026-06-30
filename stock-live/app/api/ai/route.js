// app/api/ai/route.js
// （選用）用 LLM 即時生成研究報告。未設定 ANTHROPIC_API_KEY 時會回傳提示。
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const key = process.env.ANTHROPIC_API_KEY;
  const data = await request.json().catch(() => null);
  if (!data) return Response.json({ error: "缺少資料" }, { status: 400 });
  if (!key) {
    return Response.json({
      report:
        "（尚未設定 ANTHROPIC_API_KEY，故未生成 AI 報告。）\n\n請在 .env.local 填入金鑰後，本區塊會依即時資料自動產出客觀的研究分析。",
    });
  }

  const prompt = `你是專業且客觀的股票研究分析師。請依以下「即時資料」為「${data.name}（${data.symbol}）」撰寫一份繁體中文研究報告，包含：一、公司摘要 二、投資亮點 三、財務觀察 四、主要風險 五、結論。
要求：客觀、不誇大、不給買賣建議、避免「保證獲利／一定上漲」等字眼，財務術語請附簡短解釋。

即時資料：${JSON.stringify({
    price: data.price, changePct: data.changePct, marketCap: data.marketCap,
    pe: data.pe, eps: data.eps, roe: data.roe, grossMargin: data.grossMargin,
    industry: data.industry, news: (data.news || []).map((n) => n.title),
  })}`;

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1200,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const j = await r.json();
    const text = (j.content || []).map((c) => c.text || "").join("\n").trim();
    return Response.json({ report: text || "（未取得回應）" });
  } catch {
    return Response.json({ report: "AI 報告生成失敗，請稍後再試。" }, { status: 500 });
  }
}
