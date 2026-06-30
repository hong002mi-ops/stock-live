"use client";
import React, { useState } from "react";
import {
  Search, Building2, Newspaper, Sparkles, FileText, Info, ArrowUpRight,
  ArrowDownRight, Clock, AlertTriangle, Activity, ExternalLink, Loader2,
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";

const SAMPLES = [
  { q: "NVDA", label: "NVDA · 輝達" },
  { q: "AAPL", label: "AAPL · 蘋果" },
  { q: "TSLA", label: "TSLA · 特斯拉" },
  { q: "2330", label: "2330 · 台積電" },
];

const SENT = {
  正面: "bg-emerald-50 border-emerald-200 text-emerald-700",
  負面: "bg-rose-50 border-rose-200 text-rose-700",
  中性: "bg-slate-50 border-slate-200 text-slate-600",
};

function scoreColor(v) {
  if (v >= 80) return "#10b981";
  if (v >= 60) return "#6366f1";
  if (v >= 40) return "#f59e0b";
  return "#f43f5e";
}

function Gauge({ value }) {
  const R = 78, C = 2 * Math.PI * R, off = C * (1 - value / 100), col = scoreColor(value);
  return (
    <div className="relative w-[190px] h-[190px] mx-auto">
      <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90">
        <circle cx="100" cy="100" r={R} fill="none" stroke="#eef0f5" strokeWidth="14" />
        <circle cx="100" cy="100" r={R} fill="none" stroke={col} strokeWidth="14" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={off} style={{ transition: "stroke-dashoffset 1s ease" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold tabular-nums" style={{ color: col }}>{value}</span>
        <span className="text-[11px] text-slate-400 mt-1 tracking-widest">／ 100</span>
        <span className="text-[11px] text-slate-500">規則式評分</span>
      </div>
    </div>
  );
}

const val = (v, suffix = "") => (v == null ? "—" : `${v}${suffix}`);

export default function Page() {
  const [query, setQuery] = useState("");
  const [d, setD] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [aiReport, setAiReport] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  async function search(raw) {
    const term = (raw ?? query).trim();
    if (!term) return;
    setLoading(true); setError(""); setD(null); setAiReport("");
    try {
      const r = await fetch(`/api/stock?symbol=${encodeURIComponent(term)}`);
      const j = await r.json();
      if (!r.ok) setError(j.error || "查詢失敗，請稍後再試。");
      else setD(j);
    } catch {
      setError("連線失敗，請確認網路或稍後再試。");
    } finally {
      setLoading(false);
    }
  }

  async function genAI() {
    if (!d) return;
    setAiLoading(true); setAiReport("");
    try {
      const r = await fetch("/api/ai", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d),
      });
      const j = await r.json();
      setAiReport(j.report || "（未取得回應）");
    } catch {
      setAiReport("AI 報告生成失敗。");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-500 flex items-center justify-center text-white">
              <Activity size={18} />
            </div>
            <div>
              <div className="font-bold leading-tight">AI Stock Research</div>
              <div className="text-[10px] text-slate-400">即時股票研究儀表板</div>
            </div>
          </div>
          <div className="flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && search()}
                placeholder="輸入代碼：NVDA、AAPL、2330、2330.TW"
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none" />
            </div>
            <button onClick={() => search()}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95 transition">搜尋</button>
          </div>
        </div>
        <div className="max-w-5xl mx-auto px-4 pb-2 flex items-center gap-2 flex-wrap">
          <span className="text-[11px] text-slate-400 flex items-center gap-1"><Clock size={12} /> 即時資料</span>
          {SAMPLES.map((s) => (
            <button key={s.q} onClick={() => { setQuery(s.q); search(s.q); }}
              className="text-[11px] px-2.5 py-1 rounded-full border border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600 transition">{s.label}</button>
          ))}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5">
        {loading && (
          <div className="py-20 text-center text-slate-400">
            <Loader2 className="animate-spin mx-auto mb-3" size={28} />
            正在抓取即時報價、財務與新聞…
          </div>
        )}

        {!loading && error && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center mx-auto mb-3"><AlertTriangle size={22} /></div>
            <p className="font-semibold text-slate-700">{error}</p>
            <div className="flex gap-2 justify-center mt-4 flex-wrap">
              {SAMPLES.map((s) => (
                <button key={s.q} onClick={() => { setQuery(s.q); search(s.q); }}
                  className="text-xs px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition">{s.label}</button>
              ))}
            </div>
          </div>
        )}

        {!loading && !error && !d && (
          <div className="py-24 text-center text-slate-400">
            <Activity size={32} className="mx-auto mb-3 text-slate-300" />
            輸入股票代碼，開始查詢即時研究資料。
          </div>
        )}

        {!loading && !error && d && (
          <div className="space-y-5">
            {/* 資料來源提示 */}
            {d.notes?.length > 0 && (
              <div className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex gap-2">
                <Info size={14} className="shrink-0 mt-0.5" />
                <span>{d.notes.join("｜")}（其餘資料正常顯示，系統不會中斷）</span>
              </div>
            )}

            {/* 總覽 */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-xl font-bold text-slate-900">{d.name}</h1>
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-500">{d.symbol}</span>
                    {d.exchange && <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-500">{d.exchange}</span>}
                  </div>
                  {d.industry && <div className="text-sm text-indigo-600 mt-1 flex items-center gap-1"><Building2 size={13} /> {d.industry}</div>}
                </div>
                <div className="text-right shrink-0">
                  <div className="text-3xl font-bold tabular-nums">
                    {d.currency === "TWD" ? "NT$" : "$"}{d.price?.toLocaleString()}
                  </div>
                  {d.changePct != null && (
                    <div className={`mt-1 inline-flex items-center gap-0.5 font-semibold ${d.changePct >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {d.changePct >= 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                      {d.changePct >= 0 ? "+" : ""}{d.changePct}% <span className="text-xs text-slate-400 ml-1">今日</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
                {[["市值", val(d.marketCap)], ["本益比 P/E", val(d.pe)], ["EPS", val(d.eps)],
                  [d.market === "TW" ? "股價淨值比 P/B" : "ROE", d.market === "TW" ? val(d.pb) : val(d.roe, "%")]].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-slate-50 px-3 py-2.5">
                    <div className="text-[11px] text-slate-400">{k}</div>
                    <div className="text-lg font-bold tabular-nums">{v}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-5">
              {/* 股價走勢 */}
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
                <div className="text-sm font-bold text-slate-700 mb-3">股價走勢 · 近一年</div>
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={d.priceHistory} margin={{ top: 4, right: 8, left: -14, bottom: 0 }}>
                    <defs>
                      <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="t" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={48} domain={["auto", "auto"]} />
                    <Tooltip />
                    <Area type="monotone" dataKey="p" stroke="#6366f1" strokeWidth={2.5} fill="url(#pg)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* 評分 */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col items-center justify-center">
                <Gauge value={d.scores?.overall ?? 50} />
                <div className="grid grid-cols-2 gap-2 w-full mt-4">
                  {[["估值", d.scores?.valuation], ["獲利", d.scores?.profit], ["護城河", d.scores?.moat], ["情緒", d.scores?.sentiment]].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-slate-100 px-3 py-1.5 text-center">
                      <div className="text-[11px] text-slate-400">{k}</div>
                      <div className="font-bold tabular-nums" style={{ color: scoreColor(v ?? 50) }}>{v ?? "—"}</div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400 mt-3 text-center">依即時指標計算，非投資建議</p>
              </div>
            </div>

            {/* 新聞 */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600"><Newspaper size={17} /></div>
                <h2 className="text-base font-bold text-slate-800">最新新聞</h2>
                <span className="text-xs text-slate-400">含簡易情緒判斷</span>
              </div>
              {d.news ? (
                <div className="space-y-2.5">
                  {d.news.map((n, i) => (
                    <a key={i} href={n.url} target="_blank" rel="noreferrer"
                      className="block p-4 rounded-xl border border-slate-100 hover:border-indigo-200 hover:shadow-sm transition">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-semibold text-slate-800 text-sm leading-snug flex items-center gap-1">
                          {n.title} <ExternalLink size={12} className="text-slate-300 shrink-0" />
                        </h3>
                        <span className={`shrink-0 text-[11px] px-2 py-0.5 rounded-full border ${SENT[n.sentiment] || SENT["中性"]}`}>{n.sentiment}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1.5">{n.src} · {n.date}</div>
                    </a>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-400">新聞資料暫時無法取得。</p>}
            </div>

            {/* AI 報告 */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-violet-50 flex items-center justify-center text-violet-600"><Sparkles size={17} /></div>
                  <h2 className="text-base font-bold text-slate-800">AI 研究報告</h2>
                </div>
                <button onClick={genAI} disabled={aiLoading}
                  className="px-3.5 py-1.5 text-sm font-semibold rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50 inline-flex items-center gap-1.5">
                  {aiLoading ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                  {aiLoading ? "生成中…" : "生成報告"}
                </button>
              </div>
              {aiReport
                ? <div className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{aiReport}</div>
                : <p className="text-sm text-slate-400">點「生成報告」，AI 會依即時資料撰寫客觀分析（需設定 ANTHROPIC_API_KEY）。</p>}
            </div>
          </div>
        )}

        <footer className="mt-8 mb-4">
          <div className="p-4 rounded-xl bg-slate-100 text-xs text-slate-500 leading-relaxed flex gap-2">
            <Info size={15} className="shrink-0 mt-0.5 text-slate-400" />
            本平台提供之內容僅作為研究與資訊整理參考，不構成任何投資建議。投資有風險，請自行判斷並諮詢專業人士。
          </div>
        </footer>
      </main>
    </div>
  );
}
