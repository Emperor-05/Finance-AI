import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, X, RefreshCw, ChevronDown, ChevronUp, ArrowLeft,
  TrendingUp, TrendingDown, Minus, Copy, Check, BookOpen, Download,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import {
  ResponsiveContainer, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000/api/";
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

// ── Helpers ────────────────────────────────────────────────────────────────────
const fmt  = (n, d = 2) => (n != null && !isNaN(n) ? Number(n).toFixed(d) : "—");
const fmtPct = (n) =>
  n != null && !isNaN(n) ? `${Number(n) > 0 ? "+" : ""}${Number(n).toFixed(2)}%` : "—";

// Currency-aware formatters
const CURRENCY_SYMBOL = { USD: "$", EUR: "€", GBP: "£", JPY: "¥", INR: "₹" };
const currSym = (currency) => CURRENCY_SYMBOL[currency] || currency || "₹";
const fmtPrice = (n, currency) => `${currSym(currency)}${fmt(n)}`;
const fmtB = (n, currency = "INR") =>
  n ? `${currSym(currency)}${(n / 1e7).toFixed(0)} Cr` : "—";
const fmtCr = (n, currency = "INR") =>
  n && !isNaN(n) ? `${currSym(currency)}${Number(n).toLocaleString("en-IN")} Cr` : "—";

const sigColors = {
  BUY:  { bg: "bg-green-500/20",  border: "border-green-500/50",  text: "text-green-400"  },
  SELL: { bg: "bg-red-500/20",    border: "border-red-500/50",    text: "text-red-400"    },
  HOLD: { bg: "bg-yellow-500/20", border: "border-yellow-500/50", text: "text-yellow-400" },
};
const sc = (s) => sigColors[s] || { bg: "bg-gray-500/20", border: "border-gray-500/40", text: "text-gray-400" };

// ── Constants ──────────────────────────────────────────────────────────────────
const AGENT_META = {
  technical_analyst:   { label: "Technical",   color: "#3b82f6", icon: "📈" },
  fundamental_analyst: { label: "Fundamental", color: "#8b5cf6", icon: "📊" },
  sentiment_analyst:   { label: "Sentiment",   color: "#f59e0b", icon: "📰" },
  screener_analyst:    { label: "Screener",    color: "#10b981", icon: "🔍" },
  quote_agent:         { label: "Quote",       color: "#06b6d4", icon: "💹" },
};

const TOOL_LABELS = {
  get_stock_quote:           "Fetching live quote",
  get_historical_data:       "Loading price history",
  get_technical_indicators:  "Computing RSI · MACD · Bollinger",
  get_fundamental_data:      "Fetching P/E · ROE · margins",
  compare_stocks:            "Comparing stocks side-by-side",
  get_balance_sheet:         "Loading balance sheet",
  compare_sector_peers:      "Comparing sector peers",
  get_news_sentiment:        "Analysing news with FinBERT",
  screen_stocks_by_strategy: "Screening on Screener.in",
};

const QUICK = [
  { label: "I'm new — where to start?", q: "I'm new to investing. What do you suggest for my finances? Where should I start?" },
  { label: "Full Analysis: Reliance",   q: "Full analysis of RELIANCE — technical, fundamental and sentiment." },
  { label: "SIP vs Lumpsum",            q: "What is SIP and when should I choose SIP over lumpsum investment?" },
  { label: "Technical: TCS",            q: "Technical analysis and trading signal for TCS." },
  { label: "Fundamental: Infosys",      q: "Is INFY undervalued? Fundamental analysis with Graham Number." },
  { label: "Momentum stocks",           q: "Screen the best Momentum-Trading stocks in India right now." },
  { label: "Tax saving options",        q: "What are the best tax saving investment options in India under 80C?" },
  { label: "Analyse META",              q: "Analyse META stock — technical and fundamental." },
];

const WELCOME = {
  id: "welcome", role: "assistant", agents: [], tools: [], cards: [], ts: new Date(),
  content: `## Welcome to AI Stock Analyst & Finance Coach

I can help with **stock analysis** and **general finance questions** — ask anything:

**Stock Analysis:**
- *"Full analysis of RELIANCE"* — Technical + Fundamental + Sentiment
- *"Is TCS undervalued?"* — Graham Number, P/E, ROE
- *"Best momentum stocks today"* — Live screener results
- *"Technical signal for HDFCBANK"* — RSI, MACD, BUY/SELL/HOLD

**General Finance:**
- *"I'm new — where should I start investing?"*
- *"What is SIP and how does it work?"*
- *"Best tax saving options under 80C?"*
- *"How much should I keep in emergency fund?"*

Indian stocks auto-resolve to NSE (e.g. RELIANCE → RELIANCE.NS)`,
};

// ── Markdown Renderer ──────────────────────────────────────────────────────────
function parseInline(text, key = 0) {
  if (!text) return "";
  const parts = [];
  const re = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`)/g;
  let last = 0, m, idx = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[0].startsWith("**"))
      parts.push(<strong key={`b${idx++}`} className="text-white font-semibold">{m[2]}</strong>);
    else if (m[0].startsWith("*"))
      parts.push(<em key={`i${idx++}`} className="text-gray-200 italic">{m[3]}</em>);
    else
      parts.push(<code key={`c${idx++}`} className="bg-white/10 text-green-300 px-1.5 py-0.5 rounded text-xs font-mono">{m[4]}</code>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.length > 0 ? parts : text;
}

function renderMd(text) {
  if (!text) return null;
  const lines = text.split("\n");
  const elements = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }  // skip blank lines — keep output tight
    if (line.startsWith("# "))
      elements.push(<h1 key={i} className="text-lg font-bold text-white mt-4 mb-2 leading-tight">{parseInline(line.slice(2))}</h1>);
    else if (line.startsWith("## "))
      elements.push(
        <h2 key={i} className="flex items-center gap-2 text-base font-bold text-blue-300 mt-4 mb-2">
          <span className="w-1 h-4 bg-blue-500 rounded-full inline-block flex-shrink-0" />
          {parseInline(line.slice(3))}
        </h2>
      );
    else if (line.startsWith("### "))
      elements.push(<h3 key={i} className="text-sm font-bold text-purple-300 mt-3 mb-1">{parseInline(line.slice(4))}</h3>);
    else if (line.trim().startsWith("- ") || line.trim().startsWith("* "))
      elements.push(
        <div key={i} className="flex items-start gap-2 mb-1.5">
          <span className="text-blue-400 mt-0.5 flex-shrink-0 text-xs">▸</span>
          <span className="text-gray-200 text-sm leading-relaxed">{parseInline(line.trim().slice(2))}</span>
        </div>
      );
    else if (/^\d+\.\s/.test(line.trim())) {
      const num = line.trim().match(/^(\d+)/)[1];
      elements.push(
        <div key={i} className="flex items-start gap-2 mb-1.5">
          <span className="text-blue-400 font-semibold text-sm flex-shrink-0 min-w-[1.2rem]">{num}.</span>
          <span className="text-gray-200 text-sm leading-relaxed">{parseInline(line.trim().replace(/^\d+\.\s*/, ""))}</span>
        </div>
      );
    } else if (line.startsWith("|")) {
      const tableLines = [];
      while (i < lines.length && lines[i].startsWith("|")) { tableLines.push(lines[i]); i++; }
      const rows = tableLines
        .filter(l => !/^\|[-| ]+\|$/.test(l))
        .map(l => l.split("|").filter((_, j, a) => j > 0 && j < a.length - 1).map(c => c.trim()));
      if (rows.length > 0)
        elements.push(
          <div key={i} className="my-3 overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-xs">
              <thead className="bg-white/10">
                <tr>{rows[0].map((c, j) => <th key={j} className="px-3 py-2 text-left text-white/70 font-semibold whitespace-nowrap">{c}</th>)}</tr>
              </thead>
              <tbody>
                {rows.slice(1).map((row, r) => (
                  <tr key={r} className="border-t border-white/8 hover:bg-white/5">
                    {row.map((c, j) => <td key={j} className="px-3 py-2 text-gray-300 whitespace-nowrap">{c}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      continue;
    } else {
      elements.push(<p key={i} className="text-gray-300 text-sm leading-relaxed mb-1.5">{parseInline(line)}</p>);
    }
    i++;
  }
  return elements;
}

// ── Shared Sub-components ──────────────────────────────────────────────────────
const MetricBox = ({ label, value, sub, green }) => (
  <div className={`p-3 rounded-xl border flex flex-col ${green ? "bg-green-500/12 border-green-500/30" : "bg-white/6 border-white/12"}`}>
    <span className="text-xs text-gray-400 mb-0.5 truncate">{label}</span>
    <span className={`text-sm font-bold truncate ${green ? "text-green-300" : "text-white"}`}>{value}</span>
    {sub && <span className="text-xs text-gray-500 mt-0.5">{sub}</span>}
  </div>
);

const SignalPill = ({ signal, large }) => {
  const c = sc(signal);
  const Icon = signal === "BUY" ? TrendingUp : signal === "SELL" ? TrendingDown : Minus;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border font-bold ${c.bg} ${c.border} ${c.text}
      ${large ? "text-base px-4 py-2" : "text-xs px-2.5 py-1"}`}>
      <Icon className={large ? "w-5 h-5" : "w-3.5 h-3.5"} /> {signal}
    </span>
  );
};

const CardWrapper = ({ children, gradient, className = "" }) => (
  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
    className={`rounded-2xl border border-white/15 backdrop-blur-sm p-5 mb-3 ${gradient} ${className}`}>
    {children}
  </motion.div>
);

// ── Data Cards ─────────────────────────────────────────────────────────────────

const QuoteCard = ({ data }) => {
  if (data.error || !data.price) return null;
  const up  = Number(data.change_pct) >= 0;
  const cur = data.currency || "INR";
  const sym = currSym(cur);
  const lo  = data["52w_low"], hi = data["52w_high"], pr = data.price;
  const pct52 = hi && lo && hi !== lo ? Math.min(100, Math.max(0, ((pr - lo) / (hi - lo)) * 100)) : 50;
  return (
    <CardWrapper gradient="bg-gradient-to-br from-blue-900/50 to-indigo-900/40">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">{data.ticker}</p>
          <h3 className="text-white font-bold text-xl leading-tight">{data.name || data.ticker}</h3>
          <p className="text-xs text-gray-400 mt-0.5">{data.sector} · {cur}</p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold text-white">{sym}{fmt(data.price)}</p>
          {data.inr_price && cur !== "INR" && (
            <p className="text-sm text-gray-400 mt-0.5">≈ ₹{Number(data.inr_price).toLocaleString("en-IN")}</p>
          )}
          <p className={`text-sm font-semibold mt-0.5 ${up ? "text-green-400" : "text-red-400"}`}>
            {up ? "▲" : "▼"} {fmtPct(data.change_pct)} today
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-4">
        <MetricBox label="Day High"   value={`${sym}${fmt(data.day_high)}`} />
        <MetricBox label="Day Low"    value={`${sym}${fmt(data.day_low)}`} />
        <MetricBox label="Market Cap" value={data.market_cap_cr !== "N/A" ? fmtCr(data.market_cap_cr, cur) : "N/A"} />
      </div>

      <div className="flex items-center justify-between text-xs text-gray-400 gap-2">
        <span className="whitespace-nowrap">52W Low {sym}{fmt(lo)}</span>
        <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden mx-1">
          <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500"
            style={{ width: `${pct52}%` }} />
        </div>
        <span className="whitespace-nowrap">{sym}{fmt(hi)} High</span>
      </div>
    </CardWrapper>
  );
};

const TechCard = ({ data }) => {
  if (data.error) return null;
  const overall = data.overall || "HOLD";
  const rsi = data.rsi_14;
  const rsiColor = rsi < 30 ? "text-green-400" : rsi > 70 ? "text-red-400" : "text-yellow-400";
  const rsiBarColor = rsi < 30 ? "#22c55e" : rsi > 70 ? "#ef4444" : "#eab308";
  return (
    <CardWrapper gradient="bg-gradient-to-br from-indigo-900/50 to-blue-900/40">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Technical Analysis · {data.ticker}</p>
          <p className="text-white/60 text-sm">Price <span className="text-white font-semibold">₹{fmt(data.price)}</span></p>
        </div>
        <SignalPill signal={overall} large />
      </div>

      {rsi != null && (
        <div className="mb-4">
          <div className="flex justify-between text-xs mb-1">
            <span className="text-gray-300">RSI (14)</span>
            <span className={`font-bold ${rsiColor}`}>
              {fmt(rsi)} {rsi < 30 ? "· Oversold" : rsi > 70 ? "· Overbought" : "· Neutral"}
            </span>
          </div>
          <div className="h-2 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, rsi)}%`, background: rsiBarColor }} />
          </div>
          <div className="flex justify-between text-xs text-gray-500 mt-0.5 px-0.5">
            <span>0</span><span>30</span><span>50</span><span>70</span><span>100</span>
          </div>
        </div>
      )}

      {data.macd && (
        <div className="p-3 bg-white/5 rounded-xl border border-white/10 mb-4">
          <p className="text-xs text-gray-400 mb-2">MACD (12/26/9)</p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-xs text-gray-400">MACD Line</p>
              <p className="text-sm font-semibold text-white">{fmt(data.macd.line, 3)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Signal</p>
              <p className="text-sm font-semibold text-white">{fmt(data.macd.signal, 3)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Histogram</p>
              <p className={`text-sm font-semibold ${data.macd.histogram > 0 ? "text-green-400" : "text-red-400"}`}>
                {data.macd.histogram > 0 ? "+" : ""}{fmt(data.macd.histogram, 3)}
              </p>
            </div>
          </div>
          <p className={`text-xs text-center mt-2 font-medium ${data.macd.trend === "Bullish" ? "text-green-400" : "text-red-400"}`}>
            {data.macd.trend}
          </p>
        </div>
      )}

      {data.bollinger && (
        <div className="p-3 bg-white/5 rounded-xl border border-white/10 mb-4">
          <p className="text-xs text-gray-400 mb-2">Bollinger Bands (20, 2σ)</p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="text-xs text-gray-400">Upper</p><p className="text-xs font-semibold text-red-300">₹{fmt(data.bollinger.upper)}</p></div>
            <div><p className="text-xs text-gray-400">Mid</p><p className="text-xs font-semibold text-white">₹{fmt(data.bollinger.mid)}</p></div>
            <div><p className="text-xs text-gray-400">Lower</p><p className="text-xs font-semibold text-green-300">₹{fmt(data.bollinger.lower)}</p></div>
          </div>
        </div>
      )}

      {data.ma && (
        <div className="grid grid-cols-3 gap-2">
          <MetricBox label="SMA 20"  value={`₹${fmt(data.ma.sma20)}`}  green={data.price > data.ma.sma20} />
          <MetricBox label="SMA 50"  value={`₹${fmt(data.ma.sma50)}`}  green={data.price > data.ma.sma50} />
          {data.ma.sma200 && <MetricBox label="SMA 200" value={`₹${fmt(data.ma.sma200)}`} green={data.price > data.ma.sma200} />}
        </div>
      )}

      {data.support_resistance && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <MetricBox label="Support"    value={`₹${fmt(data.support_resistance.support)}`} />
          <MetricBox label="Pivot"      value={`₹${fmt(data.support_resistance.pivot)}`}   />
          <MetricBox label="Resistance" value={`₹${fmt(data.support_resistance.resistance)}`} />
        </div>
      )}
    </CardWrapper>
  );
};

const FundCard = ({ data }) => {
  if (data.error) return null;
  const v = data.valuation || {};
  const p = data.profitability || {};
  const g = data.growth || {};
  const intr = data.intrinsic || {};
  const verdictColor = intr.verdict === "Undervalued" ? "text-green-400"
    : intr.verdict === "Overvalued" ? "text-red-400" : "text-yellow-400";
  return (
    <CardWrapper gradient="bg-gradient-to-br from-purple-900/50 to-indigo-900/40">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Fundamental Analysis</p>
          <p className="text-white font-bold text-base">{data.name || data.ticker}</p>
          <p className="text-xs text-gray-400">{data.sector}</p>
        </div>
        {intr.verdict && (
          <span className={`text-sm font-bold px-3 py-1.5 rounded-full bg-white/10 border border-white/20 ${verdictColor}`}>
            {intr.verdict}
          </span>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 mb-3">
        <MetricBox label="P/E"       value={fmt(v.pe, 1)}       sub="Trailing" />
        <MetricBox label="Fwd P/E"   value={fmt(v.fwd_pe, 1)}   />
        <MetricBox label="P/B"       value={fmt(v.pb, 2)}       />
        <MetricBox label="EV/EBITDA" value={fmt(v.ev_ebitda, 1)}/>
      </div>

      <div className="grid grid-cols-4 gap-2 mb-4">
        <MetricBox label="ROE %"         value={`${fmt(p.roe_pct)}%`}        green={p.roe_pct > 15}  />
        <MetricBox label="Net Margin %"  value={`${fmt(p.net_margin_pct)}%`} green={p.net_margin_pct > 10} />
        <MetricBox label="Rev Growth %"  value={fmtPct(g.rev_growth_pct)}    />
        <MetricBox label="EPS"           value={fmt(g.eps_trailing)}         />
      </div>

      {intr.graham != null && (
        <div className="p-4 bg-white/5 rounded-xl border border-white/10">
          <p className="text-xs text-gray-400 mb-3 uppercase tracking-widest">Graham Number · Intrinsic Value</p>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-white">₹{fmt(intr.graham)}</p>
              <p className="text-xs text-gray-400 mt-0.5">Current Price: ₹{fmt(intr.price)}</p>
            </div>
            {intr.mos_pct != null && (
              <div className="text-right">
                <p className={`text-2xl font-bold ${intr.mos_pct > 0 ? "text-green-400" : "text-red-400"}`}>
                  {intr.mos_pct > 0 ? "+" : ""}{fmt(intr.mos_pct)}%
                </p>
                <p className="text-xs text-gray-400 mt-0.5">Margin of Safety</p>
              </div>
            )}
          </div>
          {intr.mos_pct != null && (
            <div className="mt-3 h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${intr.mos_pct > 0 ? "bg-green-500" : "bg-red-500"}`}
                style={{ width: `${Math.min(100, Math.abs(intr.mos_pct))}%` }} />
            </div>
          )}
        </div>
      )}
    </CardWrapper>
  );
};

const SentimentCard = ({ data }) => {
  if (data.error || !data.reputation_score) return null;
  const score = data.reputation_score;
  const scoreColor = score > 65 ? "text-green-400" : score < 35 ? "text-red-400" : "text-yellow-400";
  const barColor   = score > 65 ? "#22c55e"        : score < 35 ? "#ef4444"      : "#eab308";
  const dist = data.distribution || {};
  return (
    <CardWrapper gradient="bg-gradient-to-br from-amber-900/40 to-orange-900/30">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">News Sentiment · FinBERT</p>
          <p className="text-white font-bold text-base">{data.company}</p>
          <p className="text-xs text-gray-400">{data.articles} articles analysed</p>
        </div>
        <div className="text-right">
          <p className={`text-4xl font-bold ${scoreColor}`}>{score}</p>
          <p className="text-xs text-gray-400">/ 100</p>
          <p className={`text-sm font-semibold mt-1 ${scoreColor}`}>{data.verdict}</p>
        </div>
      </div>

      <div className="mb-4">
        <div className="h-2.5 bg-white/10 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${score}%`, background: barColor }} />
        </div>
        <div className="flex justify-between text-xs text-gray-500 mt-1 px-0.5">
          <span>Negative</span><span>Neutral</span><span>Positive</span>
        </div>
      </div>

      {Object.keys(dist).length > 0 && (
        <div className="flex gap-2 mb-4">
          {[["positive", "bg-green-500/15 border-green-500/30 text-green-400"],
            ["neutral",  "bg-gray-500/15  border-gray-500/30  text-gray-400"],
            ["negative", "bg-red-500/15   border-red-500/30   text-red-400"]].map(([k, cls]) => (
            <div key={k} className={`flex-1 text-center py-2 rounded-xl border text-xs font-semibold ${cls}`}>
              {dist[k] || 0}% {k}
            </div>
          ))}
        </div>
      )}

      {data.top_articles?.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-gray-400 uppercase tracking-widest mb-2">Top Headlines</p>
          {data.top_articles.slice(0, 4).map((a, i) => (
            <div key={i} className="flex items-start gap-2 p-2.5 bg-white/5 rounded-xl border border-white/8">
              <span className={`mt-1 w-2 h-2 rounded-full flex-shrink-0
                ${a.sentiment === "positive" ? "bg-green-400" : a.sentiment === "negative" ? "bg-red-400" : "bg-gray-400"}`} />
              <div className="min-w-0">
                <p className="text-xs text-gray-300 leading-snug">{a.title}</p>
                {a.source && <p className="text-xs text-gray-500 mt-0.5">{a.source}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </CardWrapper>
  );
};

const ScreenerCard = ({ data }) => {
  if (data.error || !data.stocks?.length) return null;
  const cols = data.stocks[0]?.metrics ? Object.keys(data.stocks[0].metrics).slice(0, 5) : [];
  return (
    <CardWrapper gradient="bg-gradient-to-br from-emerald-900/40 to-teal-900/30">
      <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Screener.in · {data.strategy}</p>
      <p className="text-white font-bold text-base mb-4">{data.found} Stocks Found</p>
      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-xs">
          <thead className="bg-white/8">
            <tr>
              <th className="text-left px-3 py-2 text-gray-400 font-medium">#</th>
              <th className="text-left px-3 py-2 text-gray-400 font-medium">Symbol</th>
              {cols.map(c => <th key={c} className="text-right px-3 py-2 text-gray-400 font-medium whitespace-nowrap">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {data.stocks.slice(0, 8).map((s, i) => (
              <tr key={i} className="border-t border-white/10 hover:bg-white/5 transition-colors">
                <td className="px-3 py-2 text-gray-500">{i + 1}</td>
                <td className="px-3 py-2 text-blue-400 font-mono font-semibold">{s.symbol?.replace(".NS", "")}</td>
                {cols.map(c => <td key={c} className="px-3 py-2 text-right text-white/60">{s.metrics?.[c] || "—"}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CardWrapper>
  );
};

const PeerCard = ({ data }) => {
  if (data.error || !data.peers?.length) return null;
  const isGlobal = data.market === "US/Global";
  const fmtMktCap = (p) => {
    if (p.mktcap != null) return `${p.mktcap}${p.mktcap_unit === "B USD" ? "B" : "k Cr"}`;
    if (p.mktcap_cr)      return `₹${(p.mktcap_cr / 100).toFixed(0)}k Cr`;
    return "—";
  };
  return (
    <CardWrapper gradient="bg-gradient-to-br from-violet-900/40 to-purple-900/30">
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs text-gray-400 uppercase tracking-widest">Sector Peers · {data.sector}</p>
        {isGlobal && (
          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300">Global</span>
        )}
      </div>
      <p className="text-white font-bold text-base mb-4">
        Peers of {data.ticker?.replace(".NS","").replace(".BO","")}
      </p>
      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-xs">
          <thead className="bg-white/8">
            <tr>
              {["Company", "P/E", "P/B", "ROE %", isGlobal ? "Mkt Cap (B)" : "Mkt Cap"].map(h => (
                <th key={h} className={`px-3 py-2 text-gray-400 font-medium ${h === "Company" ? "text-left" : "text-right"}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.peers.map((p, i) => (
              <tr key={i} className={`border-t border-white/10 transition-colors
                ${p.ticker === data.ticker ? "bg-blue-500/10" : "hover:bg-white/5"}`}>
                <td className="px-3 py-2">
                  <p className="text-gray-200 font-mono">{p.ticker?.replace(".NS","").replace(".BO","")}</p>
                  <p className="text-gray-400 truncate max-w-[110px]">{p.name}</p>
                </td>
                <td className="px-3 py-2 text-right text-gray-300">{fmt(p.pe, 1)}</td>
                <td className="px-3 py-2 text-right text-gray-300">{fmt(p.pb, 2)}</td>
                <td className={`px-3 py-2 text-right font-semibold ${(p.roe_pct || 0) > 15 ? "text-green-400" : "text-gray-300"}`}>
                  {fmt(p.roe_pct)}%
                </td>
                <td className="px-3 py-2 text-right text-gray-400">{fmtMktCap(p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CardWrapper>
  );
};

const BalanceCard = ({ data }) => {
  if (!data.balance_sheet && !data.income) return null;
  const bs = data.balance_sheet || {};
  const inc = data.income || {};
  return (
    <CardWrapper gradient="bg-gradient-to-br from-slate-900/50 to-blue-900/30">
      <p className="text-xs text-gray-400 uppercase tracking-widest mb-4">Balance Sheet & Financials</p>
      <div className="grid grid-cols-2 gap-4">
        {bs.date && (
          <div>
            <p className="text-xs text-gray-500 mb-3 font-medium">Balance Sheet · {bs.date}</p>
            <div className="space-y-2">
              {[["Total Assets", bs.total_assets], ["Equity", bs.equity], ["Total Debt", bs.total_debt], ["Cash", bs.cash]].map(([l, v]) => (
                <div key={l} className="flex justify-between text-xs border-b border-white/10 pb-1.5">
                  <span className="text-gray-300">{l}</span>
                  <span className="text-gray-200 font-semibold">{fmtB(v)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {inc.date && (
          <div>
            <p className="text-xs text-gray-500 mb-3 font-medium">Income · {inc.date}</p>
            <div className="space-y-2">
              {[["Revenue", inc.revenue], ["Gross Profit", inc.gross_profit], ["Net Income", inc.net_income], ["EBITDA", inc.ebitda]].map(([l, v]) => (
                <div key={l} className="flex justify-between text-xs border-b border-white/10 pb-1.5">
                  <span className="text-gray-300">{l}</span>
                  <span className="text-gray-200 font-semibold">{fmtB(v)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </CardWrapper>
  );
};

// ── Historical Price Chart ─────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="px-3 py-2 rounded-xl border text-xs"
      style={{ background: "rgba(15,12,41,0.95)", borderColor: "rgba(99,102,241,0.4)" }}>
      <p className="text-gray-400 mb-1">{label}</p>
      <p className="text-teal-300 font-bold">₹{Number(payload[0].value).toFixed(2)}</p>
    </div>
  );
};

const HistoricalChart = ({ data }) => {
  if (data.error || !data.chart_data?.length) return null;
  const up = data.total_return_pct >= 0;
  const lineColor = up ? "#2dd4bf" : "#f87171";

  // Thin out data for chart (show ~60 points max for performance)
  const pts = data.chart_data;
  const step = Math.max(1, Math.floor(pts.length / 60));
  const chartPts = pts.filter((_, i) => i % step === 0 || i === pts.length - 1)
    .map(r => ({ date: r.Date?.slice(5), full: r.Date, close: r.Close }));

  return (
    <CardWrapper gradient="bg-gradient-to-br from-slate-900/60 to-blue-950/50">
      <div className="flex items-start justify-between mb-1">
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-widest mb-0.5">
            {data.ticker} · Price History · {data.period}
          </p>
          <p className="text-white font-bold text-base">
            {data.ticker?.replace(".NS", "")} Closing Price
          </p>
        </div>
        <div className="text-right">
          <p className={`text-lg font-bold ${up ? "text-teal-400" : "text-red-400"}`}>
            {up ? "+" : ""}{fmt(data.total_return_pct)}%
          </p>
          <p className="text-xs text-gray-400">{data.period} return</p>
        </div>
      </div>

      <div className="my-4" style={{ height: 200 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartPts} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="date" tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }}
              interval={Math.floor(chartPts.length / 6)} tickLine={false} axisLine={false} />
            <YAxis tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }}
              tickLine={false} axisLine={false} width={55}
              tickFormatter={v => `₹${v >= 1000 ? (v/1000).toFixed(1)+"k" : v}`} />
            <Tooltip content={<CustomTooltip />} />
            <Line type="monotone" dataKey="close" stroke={lineColor} strokeWidth={2}
              dot={false} activeDot={{ r: 4, fill: lineColor, stroke: "rgba(255,255,255,0.2)", strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-4 gap-2">
        <MetricBox label="Start" value={`₹${fmt(data.start_price)}`} />
        <MetricBox label="End"   value={`₹${fmt(data.end_price)}`}   green={up} />
        <MetricBox label="Period High" value={`₹${fmt(data.period_high)}`} sub={data.period_high_date} />
        <MetricBox label="Max Drawdown" value={`${fmt(data.max_drawdown_pct)}%`} />
      </div>
    </CardWrapper>
  );
};

// ── Comparison Card ────────────────────────────────────────────────────────────
const ComparisonBar = ({ label, v1, v2, unit = "", lowerBetter = false, s1, s2 }) => {
  if (v1 == null && v2 == null) return null;
  const n1 = Number(v1) || 0, n2 = Number(v2) || 0;
  const max = Math.max(Math.abs(n1), Math.abs(n2), 0.001);
  const w1 = Math.min(100, Math.abs(n1) / max * 100);
  const w2 = Math.min(100, Math.abs(n2) / max * 100);
  const winner = lowerBetter
    ? (n1 < n2 ? 0 : n1 > n2 ? 1 : -1)
    : (n1 > n2 ? 0 : n1 < n2 ? 1 : -1);
  const col1 = winner === 0 ? "#22c55e" : winner === 1 ? "#ef4444" : "#94a3b8";
  const col2 = winner === 1 ? "#22c55e" : winner === 0 ? "#ef4444" : "#94a3b8";
  return (
    <div className="mb-3">
      <p className="text-xs text-gray-400 mb-1.5">{label}</p>
      <div className="flex items-center gap-2">
        <span className="text-xs font-mono w-16 text-right" style={{ color: col1 }}>
          {v1 != null ? `${Number(v1).toFixed(2)}${unit}` : "—"}
        </span>
        <div className="flex-1 flex gap-1 items-center">
          <div className="flex-1 flex justify-end">
            <div className="h-2 rounded-l-full transition-all" style={{ width: `${w1}%`, background: col1 }} />
          </div>
          <div className="flex-1">
            <div className="h-2 rounded-r-full transition-all" style={{ width: `${w2}%`, background: col2 }} />
          </div>
        </div>
        <span className="text-xs font-mono w-16" style={{ color: col2 }}>
          {v2 != null ? `${Number(v2).toFixed(2)}${unit}` : "—"}
        </span>
      </div>
    </div>
  );
};

const ComparisonCard = ({ data }) => {
  const stocks = data?.stocks;
  if (!stocks || stocks.length < 2) return null;
  const [s1, s2] = stocks;
  if (s1.error || s2.error) return null;

  const sym1 = currSym(s1.currency), sym2 = currSym(s2.currency);
  const up1 = Number(s1.change_pct) >= 0, up2 = Number(s2.change_pct) >= 0;

  // Score: count metrics where each stock wins
  const metrics = [
    { v1: s1.pe,             v2: s2.pe,             lowerBetter: true  },
    { v1: s1.roe_pct,        v2: s2.roe_pct,        lowerBetter: false },
    { v1: s1.net_margin_pct, v2: s2.net_margin_pct, lowerBetter: false },
    { v1: s1.rev_growth_pct, v2: s2.rev_growth_pct, lowerBetter: false },
    { v1: s1.gross_margin_pct, v2: s2.gross_margin_pct, lowerBetter: false },
  ];
  let wins1 = 0, wins2 = 0;
  metrics.forEach(({ v1, v2, lowerBetter }) => {
    if (v1 == null || v2 == null) return;
    const n1 = Number(v1), n2 = Number(v2);
    if (lowerBetter ? n1 < n2 : n1 > n2) wins1++;
    else if (lowerBetter ? n2 < n1 : n2 > n1) wins2++;
  });
  const overallWinner = wins1 > wins2 ? s1.ticker : wins2 > wins1 ? s2.ticker : null;

  return (
    <CardWrapper gradient="bg-gradient-to-br from-slate-900/60 to-indigo-900/40">
      {/* Header */}
      <div className="grid grid-cols-2 gap-4 mb-5 pb-4 border-b border-white/10">
        {[{ s: s1, sym: sym1, up: up1 }, { s: s2, sym: sym2, up: up2 }].map(({ s, sym, up }, i) => (
          <div key={i} className={i === 1 ? "text-right" : ""}>
            <p className="text-xs text-gray-400 uppercase tracking-widest">{s.ticker}</p>
            <p className="text-white font-bold text-base leading-tight">{s.name}</p>
            <p className="text-xs text-gray-400">{s.sector}</p>
            <p className="text-2xl font-bold text-white mt-1">{sym}{fmt(s.price)}</p>
            {s.inr_price && s.currency !== "INR" && (
              <p className="text-xs text-gray-300">≈ ₹{Number(s.inr_price).toLocaleString("en-IN")}</p>
            )}
            <p className={`text-sm font-semibold ${up ? "text-green-400" : "text-red-400"}`}>
              {up ? "▲" : "▼"} {fmtPct(s.change_pct)}
            </p>
          </div>
        ))}
      </div>

      {/* Column labels */}
      <div className="flex justify-between text-xs text-gray-400 font-semibold mb-3 px-16">
        <span>{s1.ticker?.replace(".NS","").replace(".BO","")}</span>
        <span className="text-gray-500">vs</span>
        <span>{s2.ticker?.replace(".NS","").replace(".BO","")}</span>
      </div>

      {/* Metric bars */}
      <ComparisonBar label="P/E Ratio (lower = cheaper)"      v1={s1.pe}             v2={s2.pe}             lowerBetter />
      <ComparisonBar label="P/B Ratio (lower = cheaper)"      v1={s1.pb}             v2={s2.pb}             lowerBetter />
      <ComparisonBar label="ROE % (higher = more profitable)" v1={s1.roe_pct}        v2={s2.roe_pct}        unit="%" />
      <ComparisonBar label="Net Margin % (higher = better)"   v1={s1.net_margin_pct} v2={s2.net_margin_pct} unit="%" />
      <ComparisonBar label="Revenue Growth % (higher = better)" v1={s1.rev_growth_pct} v2={s2.rev_growth_pct} unit="%" />
      <ComparisonBar label="Gross Margin % (higher = better)" v1={s1.gross_margin_pct} v2={s2.gross_margin_pct} unit="%" />

      {/* Graham / Intrinsic */}
      {(s1.graham || s2.graham) && (
        <div className="mt-3 pt-3 border-t border-white/10">
          <p className="text-xs text-gray-400 mb-2">Graham Number (Intrinsic Value)</p>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-white font-semibold">{sym1}{fmt(s1.graham)}</p>
              <p className={`text-xs font-semibold ${s1.verdict === "Undervalued" ? "text-green-400" : "text-red-400"}`}>
                {s1.verdict} · {s1.mos_pct != null ? `${fmt(s1.mos_pct)}% MoS` : ""}
              </p>
            </div>
            <div className="text-right">
              <p className="text-white font-semibold">{sym2}{fmt(s2.graham)}</p>
              <p className={`text-xs font-semibold ${s2.verdict === "Undervalued" ? "text-green-400" : "text-red-400"}`}>
                {s2.verdict} · {s2.mos_pct != null ? `${fmt(s2.mos_pct)}% MoS` : ""}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Overall winner */}
      {overallWinner && (
        <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-2">
          <span className="text-xs text-gray-400">Overall edge:</span>
          <span className="text-xs font-bold text-green-400 bg-green-500/15 border border-green-500/30 px-2 py-0.5 rounded-full">
            {overallWinner.replace(".NS","").replace(".BO","")} wins {Math.max(wins1,wins2)}/{wins1+wins2} metrics
          </span>
        </div>
      )}
    </CardWrapper>
  );
};

const DataCard = ({ tool, data }) => {
  if (!data) return null;
  // compare_stocks returns {type:"comparison", stocks:[...]}
  if (tool === "compare_stocks" || data?.type === "comparison") return <ComparisonCard data={data} />;
  switch (tool) {
    case "get_stock_quote":           return <QuoteCard      data={data} />;
    case "get_historical_data":       return <HistoricalChart data={data} />;
    case "get_technical_indicators":  return <TechCard        data={data} />;
    case "get_fundamental_data":      return <FundCard        data={data} />;
    case "get_news_sentiment":        return <SentimentCard   data={data} />;
    case "screen_stocks_by_strategy": return <ScreenerCard    data={data} />;
    case "compare_sector_peers":      return <PeerCard        data={data} />;
    case "get_balance_sheet":         return <BalanceCard     data={data} />;
    default: return null;
  }
};

// ── Agent Badge ────────────────────────────────────────────────────────────────
const AgentBadge = ({ name, active }) => {
  const m = AGENT_META[name] || { label: name, color: "#6b7280", icon: "🤖" };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-all"
      style={{ borderColor: m.color, color: m.color, background: m.color + "18", opacity: active ? 1 : 0.5 }}>
      {m.icon} {m.label}
      {active && <span className="w-1.5 h-1.5 rounded-full animate-pulse ml-0.5" style={{ background: m.color }} />}
    </span>
  );
};

// ── Follow-up suggestions based on tools used ──────────────────────────────────
function buildSuggestions(tools, cards) {
  const used = new Set(tools || []);
  const ticker = cards?.find(c => c.data?.ticker)?.data?.ticker?.replace(".NS","").replace(".BO","") || "";
  const suggestions = [];
  if (ticker) {
    if (used.has("get_stock_quote") && !used.has("get_technical_indicators"))
      suggestions.push(`Technical analysis of ${ticker}`);
    if (used.has("get_technical_indicators") && !used.has("get_fundamental_data"))
      suggestions.push(`Fundamental analysis of ${ticker}`);
    if (used.has("get_fundamental_data") && !used.has("get_news_sentiment"))
      suggestions.push(`News sentiment for ${ticker}`);
    if (used.has("get_stock_quote") || used.has("get_technical_indicators"))
      suggestions.push(`Visualize ${ticker} price over past 6 months`);
    if (!used.has("compare_sector_peers"))
      suggestions.push(`Compare ${ticker} with sector peers`);
    if (!used.has("get_balance_sheet") && used.has("get_fundamental_data"))
      suggestions.push(`Balance sheet of ${ticker}`);
  }
  if (used.has("screen_stocks_by_strategy"))
    suggestions.push("Screen momentum stocks today", "Screen long-term investment stocks");
  return suggestions.slice(0, 4);
}

// ── Message Bubble ─────────────────────────────────────────────────────────────
const Bubble = ({ msg, streaming, onSend }) => {
  const [showTools,    setShowTools]    = useState(false);
  const [copied,       setCopied]       = useState(false);
  const [showExplain,  setShowExplain]  = useState(false);
  const [explainText,  setExplainText]  = useState("");
  const [explainBusy,  setExplainBusy]  = useState(false);
  const isUser = msg.role === "user";

  const handleCopy = () => {
    const text = msg.content || "";
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleExplain = async () => {
    // If already fetched, just toggle panel
    if (explainText) { setShowExplain(v => !v); return; }
    setShowExplain(true);
    setExplainBusy(true);
    const token = Cookies.get("sessionToken");
    try {
      const resp = await fetch(`${API}stock/explain`, {
        method:  "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body:    JSON.stringify({ response: msg.content }),
      });
      const reader  = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n\n");
        buf = lines.pop();
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const ev = JSON.parse(line.slice(6));
            if (ev.type === "token") setExplainText(t => t + ev.content);
            if (ev.type === "done")  setExplainBusy(false);
            if (ev.type === "error") { setExplainText("Could not load explanation. Please retry."); setExplainBusy(false); }
          } catch (_) {}
        }
      }
    } catch (_) {
      setExplainText("Could not reach the server. Please retry.");
      setExplainBusy(false);
    }
  };

  if (isUser) return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end mb-6">
      <div className="max-w-[75%]">
        <div className="bg-gradient-to-br from-blue-600 to-purple-700 text-white rounded-2xl rounded-tr-sm px-4 py-3 text-sm shadow-lg leading-relaxed">
          {msg.content}
        </div>
        <p className="text-xs text-white/20 mt-1 text-right">
          {msg.ts?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>
    </motion.div>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-start mb-6">
      <div className="w-full">
        {/* Agent pipeline badges */}
        {msg.agents?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {msg.agents.map(a => (
              <AgentBadge key={a} name={a} active={streaming && msg.agents.at(-1) === a} />
            ))}
          </div>
        )}

        {/* Data cards — deduplicated: keep the last result per tool */}
        {(() => {
          const seen = new Map();
          (msg.cards || []).forEach(c => seen.set(c.tool, c));
          return [...seen.values()].map((c, i) => <DataCard key={i} tool={c.tool} data={c.data} />);
        })()}

        {/* Text analysis bubble */}
        {(msg.content?.trim() || streaming) && (
          <div className="rounded-xl px-5 py-4 border"
            style={{ background: "#111827", borderColor: "rgba(255,255,255,0.1)" }}>
            <div className="text-sm leading-relaxed text-gray-200">
              {renderMd(msg.content)}
            </div>
            {streaming && (
              <span className="inline-block w-1.5 h-4 bg-blue-400 animate-pulse ml-1 align-middle rounded-sm" />
            )}
          </div>
        )}

        {/* Beginner explanation panel */}
        {showExplain && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
            className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/6 px-4 py-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold">
                <BookOpen className="w-3.5 h-3.5" />
                Explained for Beginners
              </div>
              <button onClick={() => setShowExplain(false)}
                className="text-gray-500 hover:text-white/60 transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-sm text-gray-200 leading-relaxed">
              {renderMd(explainText)}
              {explainBusy && (
                <span className="inline-block w-1.5 h-3.5 bg-amber-400 animate-pulse ml-0.5 align-middle rounded-sm" />
              )}
            </div>
          </motion.div>
        )}

        {/* Tools used (collapsible) */}
        {msg.tools?.length > 0 && (
          <div className="mt-2">
            <button onClick={() => setShowTools(!showTools)}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors font-medium">
              {showTools ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {msg.tools.length} tool{msg.tools.length > 1 ? "s" : ""} used
            </button>
            {showTools && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[...new Set(msg.tools)].map((t, i) => (
                  <span key={i} className="text-xs bg-gray-800 text-gray-300 px-2.5 py-1 rounded-lg border border-gray-700">
                    {TOOL_LABELS[t] || t}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Follow-up suggestion chips */}
        {!streaming && msg.tools?.length > 0 && (() => {
          const sugs = buildSuggestions(msg.tools, msg.cards);
          return sugs.length > 0 ? (
            <div className="mt-3">
              <p className="text-xs text-gray-500 mb-2 font-medium">Suggested follow-ups</p>
              <div className="flex flex-wrap gap-2">
                {sugs.map((s, i) => (
                  <button key={i} onClick={() => onSend && onSend(s)}
                    className="text-xs px-3 py-1.5 rounded-lg font-medium border transition-all
                               text-gray-300 bg-gray-800 border-gray-600
                               hover:text-white hover:bg-blue-600/30 hover:border-blue-500/60">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : null;
        })()}

        <div className="flex items-center justify-between mt-3">
          <p className="text-xs text-gray-600">
            {msg.ts?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </p>
          {!streaming && msg.content?.trim() && (
            <div className="flex items-center gap-2">
              {msg.id !== "welcome" && (
                <button onClick={handleExplain}
                  className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition-all
                    ${showExplain
                      ? "text-amber-200 bg-amber-500/25 border-amber-500/50"
                      : "text-gray-300 bg-gray-800 border-gray-600 hover:text-amber-200 hover:bg-amber-500/20 hover:border-amber-500/50"}`}>
                  <BookOpen className="w-3.5 h-3.5" />
                  Explain simply
                </button>
              )}
              <button onClick={handleCopy}
                className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border
                           text-gray-300 bg-gray-800 border-gray-600
                           hover:text-white hover:bg-gray-700 hover:border-gray-500 transition-all">
                {copied
                  ? <><Check className="w-3.5 h-3.5 text-green-400" /><span className="text-green-400">Copied</span></>
                  : <><Copy className="w-3.5 h-3.5" /><span>Copy</span></>
                }
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

// ── Chat → text serializer (for download + coach upload) ──────────────────────
function cardToText(tool, data) {
  if (!data) return "";
  const sym = data.currency ? (CURRENCY_SYMBOL[data.currency] || data.currency) : "₹";
  const f   = (n, d = 2) => (n != null && !isNaN(n) ? Number(n).toFixed(d) : "—");
  const lines = [];

  if (tool === "get_stock_quote") {
    lines.push(`  STOCK QUOTE — ${data.ticker}`);
    lines.push(`  Company : ${data.name}`);
    lines.push(`  Price   : ${sym}${f(data.price)} (${Number(data.change_pct) >= 0 ? "+" : ""}${f(data.change_pct)}%)`);
    if (data.inr_price && data.currency !== "INR")
      lines.push(`  INR     : ₹${Number(data.inr_price).toLocaleString("en-IN")}`);
    lines.push(`  Day H/L : ${sym}${f(data.day_high)} / ${sym}${f(data.day_low)}`);
    lines.push(`  52W H/L : ${sym}${f(data["52w_high"])} / ${sym}${f(data["52w_low"])}`);
    lines.push(`  Market Cap: ₹${data.market_cap_cr} Cr  |  Sector: ${data.sector}`);
  } else if (tool === "get_technical_indicators") {
    lines.push(`  TECHNICAL INDICATORS — ${data.ticker}`);
    lines.push(`  Price   : ${f(data.price)}  |  RSI-14: ${f(data.rsi_14)}`);
    lines.push(`  MACD    : ${data.macd?.trend} (histogram ${f(data.macd?.histogram, 4)})`);
    lines.push(`  Bollinger: Upper ${f(data.bollinger?.upper)} | Mid ${f(data.bollinger?.mid)} | Lower ${f(data.bollinger?.lower)}`);
    lines.push(`  SMA20/50/200: ${f(data.ma?.sma20)} / ${f(data.ma?.sma50)} / ${f(data.ma?.sma200)}`);
    lines.push(`  Signal  : ${data.overall}  (${data.buy} BUY, ${data.sell} SELL signals)`);
  } else if (tool === "get_fundamental_data") {
    lines.push(`  FUNDAMENTAL DATA — ${data.ticker} (${data.name})`);
    lines.push(`  P/E: ${f(data.valuation?.pe)}  |  Fwd P/E: ${f(data.valuation?.fwd_pe)}  |  P/B: ${f(data.valuation?.pb)}`);
    lines.push(`  ROE: ${f(data.profitability?.roe_pct)}%  |  Net Margin: ${f(data.profitability?.net_margin_pct)}%`);
    lines.push(`  Rev Growth: ${f(data.growth?.rev_growth_pct)}%  |  D/E: ${f(data.health?.debt_equity)}`);
    if (data.intrinsic?.graham)
      lines.push(`  Graham Number: ${f(data.intrinsic.graham)}  |  MoS: ${f(data.intrinsic.mos_pct)}%  |  Verdict: ${data.intrinsic.verdict}`);
  } else if (tool === "get_historical_data") {
    lines.push(`  PRICE HISTORY — ${data.ticker} (${data.period})`);
    lines.push(`  Start: ${f(data.start_price)}  |  End: ${f(data.end_price)}  |  Return: ${f(data.total_return_pct)}%`);
    lines.push(`  Annual Volatility: ${f(data.annual_volatility_pct)}%  |  Max Drawdown: ${f(data.max_drawdown_pct)}%`);
    lines.push(`  Trend: ${data.trend}`);
    // Monthly snapshot — ~6 evenly-spaced points so the coach can reference chart shape
    if (Array.isArray(data.chart_data) && data.chart_data.length > 1) {
      const pts = data.chart_data;
      const step = Math.max(1, Math.floor(pts.length / 6));
      const samples = [];
      for (let i = 0; i < pts.length; i += step) samples.push(pts[i]);
      if (samples[samples.length - 1] !== pts[pts.length - 1]) samples.push(pts[pts.length - 1]);
      lines.push(`  Monthly price snapshot (${samples.length} points):`);
      samples.forEach(pt => lines.push(`    ${pt.Date}: ${f(pt.Close)}`));
    }
  } else if (tool === "get_news_sentiment") {
    lines.push(`  NEWS SENTIMENT — ${data.company}`);
    lines.push(`  Reputation Score: ${data.reputation_score}/100  |  Verdict: ${data.verdict}`);
    lines.push(`  Distribution: Positive ${data.distribution?.positive}% | Neutral ${data.distribution?.neutral}% | Negative ${data.distribution?.negative}%`);
  } else if (tool === "compare_stocks" && data.stocks?.length === 2) {
    const [s1, s2] = data.stocks;
    lines.push(`  COMPARISON — ${s1.ticker} vs ${s2.ticker}`);
    lines.push(`  ${s1.ticker}: ${sym}${f(s1.price)} | P/E ${f(s1.pe)} | ROE ${f(s1.roe_pct)}% | Verdict: ${s1.verdict}`);
    lines.push(`  ${s2.ticker}: ${sym}${f(s2.price)} | P/E ${f(s2.pe)} | ROE ${f(s2.roe_pct)}% | Verdict: ${s2.verdict}`);
  } else if (tool === "screen_stocks_by_strategy") {
    lines.push(`  SCREENER — ${data.strategy} (${data.found} stocks)`);
    (data.stocks || []).slice(0, 5).forEach((s, i) =>
      lines.push(`  ${i + 1}. ${s.symbol}`)
    );
  }
  return lines.join("\n");
}

function chatToText(msgs) {
  const header = [
    "AI Stock Analysis — Session Download",
    `Generated: ${new Date().toLocaleString("en-IN", { dateStyle: "long", timeStyle: "short" })}`,
    "━".repeat(60),
    "",
  ].join("\n");

  const body = msgs
    .filter(m => m.id !== "welcome" && (m.content?.trim() || m.cards?.length))
    .map(m => {
      const parts = [];
      if (m.role === "user") {
        parts.push(`USER: ${m.content}`);
      } else {
        // Cards first
        const seen = new Map();
        (m.cards || []).forEach(c => seen.set(c.tool, c));
        [...seen.values()].forEach(c => {
          const txt = cardToText(c.tool, c.data);
          if (txt) parts.push(txt);
        });
        // AI text (strip disclaimer)
        const text = (m.content || "")
          .replace(/\*Disclaimer.*?\*/s, "")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
        if (text) parts.push(`\nAI ANALYST:\n${text}`);
      }
      return parts.join("\n");
    })
    .join("\n\n" + "─".repeat(60) + "\n\n");

  return header + body + "\n\n" + "━".repeat(60) + "\n[End of Session]";
}

function downloadChat(msgs) {
  const text = chatToText(msgs);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `stock-analysis-${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Main Page ──────────────────────────────────────────────────────────────────
const STORAGE_KEY = "financeai_chat_msgs";
const THREAD_KEY  = "financeai_chat_thread";

function loadMsgs() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [WELCOME];
    const parsed = JSON.parse(raw);
    // Restore Date objects from ISO strings
    return parsed.map(m => ({ ...m, ts: new Date(m.ts) }));
  } catch (_) { return [WELCOME]; }
}

function saveMsgs(msgs) {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(msgs)); } catch (_) {}
}

const StockAnalysisPage = ({ mail }) => {
  const navigate = useNavigate();
  const [msgs,    setMsgsRaw] = useState(loadMsgs);
  const [input,   setInput]   = useState("");
  const [busy,    setBusy]    = useState(false);
  const [tool,    setTool]    = useState(null);
  const [focused, setFocused] = useState(false);
  const [thread]            = useState(() => sessionStorage.getItem(THREAD_KEY) || (() => {
    const t = uid(); sessionStorage.setItem(THREAD_KEY, t); return t;
  })());
  const endRef   = useRef(null);
  const abortRef = useRef(null);

  // Wrap setMsgs to also persist
  const setMsgs = useCallback((updater) => {
    setMsgsRaw(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      saveMsgs(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const q = sessionStorage.getItem("prefillQuery");
    if (q) { sessionStorage.removeItem("prefillQuery"); setInput(q); }
  }, []);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  const send = useCallback(async (text) => {
    const q = (text || input).trim();
    if (!q || busy) return;
    setInput(""); setBusy(true); setTool(null);

    const userMsg = { id: uid(), role: "user",      content: q,  ts: new Date(), agents: [], tools: [], cards: [] };
    const aiMsg   = { id: uid(), role: "assistant", content: "", ts: new Date(), agents: [], tools: [], cards: [] };

    // Snapshot current msgs BEFORE adding new ones — build history for context
    setMsgs(prev => {
      // Build history from existing messages (exclude welcome, exclude empty)
      const history = prev
        .filter(m => m.id !== "welcome" && m.content?.trim())
        .slice(-10)                               // last 10 messages
        .map(m => ({ role: m.role, content: m.content.slice(0, 1200) }));

      // Store on the request object for use in the fetch below
      userMsg._history = history;
      return [...prev, userMsg, aiMsg];
    });
    const aiId = aiMsg.id;

    const controller = new AbortController();
    abortRef.current = controller;
    const token = Cookies.get("sessionToken");

    // Small delay to let state settle so _history is set
    await new Promise(r => setTimeout(r, 0));

    // Get history from the msgs state snapshot (already set above)
    const history = msgs
      .filter(m => m.id !== "welcome" && m.content?.trim())
      .slice(-10)
      .map(m => ({ role: m.role, content: m.content.slice(0, 1200) }));

    try {
      const resp = await fetch(`${API}stock/chat`, {
        method:  "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body:    JSON.stringify({
          prompt:    { content: q, role: "user" },
          threadId:  thread,
          responseId: uid(),
          history,                                // conversation context
        }),
        signal:  controller.signal,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

      const reader  = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n\n");
        buf = lines.pop();
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const ev = JSON.parse(line.slice(6));
            if (ev.type === "agent_start") {
              setMsgs(p => p.map(m => m.id === aiId
                ? { ...m, agents: m.agents.includes(ev.agent) ? m.agents : [...m.agents, ev.agent] }
                : m));
              setTool(null);
            } else if (ev.type === "tool_start") {
              setTool(ev.tool);
              setMsgs(p => p.map(m => m.id === aiId ? { ...m, tools: [...m.tools, ev.tool] } : m));
            } else if (ev.type === "tool_result") {
              setMsgs(p => p.map(m => m.id === aiId
                ? { ...m, cards: [...m.cards, { tool: ev.tool, data: ev.data }] }
                : m));
            } else if (ev.type === "token") {
              setMsgs(p => p.map(m => m.id === aiId ? { ...m, content: m.content + ev.content } : m));
            } else if (ev.type === "done") {
              setTool(null); setBusy(false);
            } else if (ev.type === "error") {
              setMsgs(p => p.map(m => m.id === aiId
                ? { ...m, content: m.content + `\n\n**Error:** ${ev.content}` }
                : m));
              setBusy(false);
            }
          } catch (_) {}
        }
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setMsgs(p => p.map(m => m.id === aiId
          ? { ...m, content: "**Could not reach the AI backend.**\n\nMake sure the FastAPI server is running:\n\n```\ncd backend\npython main.py\n```" }
          : m));
      }
      setBusy(false); setTool(null);
    }
  }, [input, busy, thread]);

  return (
    <div className="fixed inset-0 flex flex-col" style={{ background: "#0d1117" }}>

      {/* Subtle top accent line */}
      <div className="absolute top-0 left-0 right-0 h-px pointer-events-none"
        style={{ background: "linear-gradient(90deg, transparent, rgba(59,130,246,0.4), transparent)" }} />

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="relative flex items-center justify-between px-5 py-3 shrink-0 border-b border-gray-800"
        style={{ background: "#161b27" }}>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/home")}
            className="p-2 text-gray-500 hover:text-white hover:bg-white/8 rounded-xl transition-all">
            <ArrowLeft className="w-4 h-4" />
          </button>
          {/* Logo badge */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
              style={{ background: "linear-gradient(135deg, #1d4ed8, #7c3aed)", boxShadow: "0 0 16px rgba(59,130,246,0.35)" }}>
              📊
            </div>
            <div>
              <h1 className="text-white font-bold text-sm leading-none tracking-tight">AI Stock Analyst</h1>
              <p className="text-gray-500 text-xs mt-0.5">LangGraph · FinBERT · NSE/BSE · Global</p>
            </div>
          </div>
        </div>

        {/* Right side: agent pills + actions */}
        <div className="flex items-center gap-2">
          <div className="hidden lg:flex items-center gap-1">
            {Object.keys(AGENT_META).map(a => <AgentBadge key={a} name={a} active={false} />)}
          </div>
          {msgs.filter(m => m.id !== "welcome" && m.content?.trim()).length > 0 && (
            <button onClick={() => downloadChat(msgs)}
              className="hidden sm:flex items-center gap-1.5 text-xs text-gray-400 hover:text-purple-300
                         px-3 py-1.5 rounded-lg border border-white/10 hover:border-purple-500/40
                         hover:bg-purple-500/10 transition-all">
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          )}
          <button
            onClick={() => { sessionStorage.removeItem(STORAGE_KEY); sessionStorage.removeItem(THREAD_KEY); setMsgs([WELCOME]); }}
            className="text-xs text-gray-400 hover:text-white px-3 py-1.5 rounded-lg border border-white/10
                       hover:border-white/20 hover:bg-white/6 transition-all">
            New chat
          </button>
        </div>
      </div>

      {/* ── Tool activity bar ────────────────────────────────────────────── */}
      <AnimatePresence>
        {tool && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            className="relative flex items-center gap-2.5 px-5 py-2 shrink-0"
            style={{ background: "rgba(37,99,235,0.1)", borderBottom: "1px solid rgba(59,130,246,0.2)" }}>
            <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-pulse" />
            <RefreshCw className="w-3 h-3 animate-spin text-blue-400" />
            <span className="text-xs text-blue-300 font-medium">{TOOL_LABELS[tool] || tool}…</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Messages — full width with generous padding ──────────────────── */}
      <div className="relative flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-5 md:px-10 py-8">
          {msgs.map(m => (
            <Bubble key={m.id} msg={m}
              streaming={busy && m === msgs[msgs.length - 1] && m.role === "assistant"}
              onSend={send} />
          ))}
          <div ref={endRef} />
        </div>
      </div>

      {/* ── Bottom panel ─────────────────────────────────────────────────── */}
      <div className="shrink-0 border-t" style={{ borderColor: "rgba(255,255,255,0.08)", background: "#0a0e1a" }}>
        <div className="max-w-4xl mx-auto px-5 md:px-10 py-4">

          {/* Quick prompts — only on empty chat */}
          {msgs.length <= 1 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {QUICK.map((p, i) => (
                <button key={i} onClick={() => send(p.q)} disabled={busy}
                  className="text-xs px-3 py-1.5 rounded-lg font-medium transition-all disabled:opacity-40
                             text-gray-300 border border-gray-700 bg-gray-800
                             hover:text-white hover:bg-blue-600/30 hover:border-blue-500/60">
                  {p.label}
                </button>
              ))}
            </div>
          )}

          {/* Input box — clearly visible, solid background */}
          <div className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
            focused
              ? "border-blue-500 shadow-[0_0_0_3px_rgba(59,130,246,0.2)]"
              : "border-gray-600 hover:border-gray-500"
          }`} style={{ background: "#131c2e" }}>

            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder="Ask about any stock — e.g. 'Full analysis of RELIANCE' or 'Best momentum stocks today'"
              rows={2}
              disabled={busy}
              className="w-full bg-transparent text-white text-sm px-4 pt-3 pb-2 resize-none
                         focus:outline-none disabled:opacity-50 leading-relaxed
                         placeholder-gray-500"
            />

            <div className="flex items-center justify-between px-4 pb-2 pt-1">
              <span className="text-xs text-gray-600 select-none">
                {busy ? "Analysing your query…" : "↵ Enter to send  ·  Shift+↵ for new line"}
              </span>
              {busy ? (
                <button onClick={() => { abortRef.current?.abort(); setBusy(false); }}
                  className="flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-xl
                             bg-red-600 hover:bg-red-500 text-white transition-colors">
                  <X className="w-4 h-4" /> Stop
                </button>
              ) : (
                <button onClick={() => send()} disabled={!input.trim()}
                  className="flex items-center gap-2 text-sm font-semibold px-5 py-2 rounded-xl
                             text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed
                             bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700
                             hover:shadow-[0_0_20px_rgba(59,130,246,0.5)]">
                  <Send className="w-4 h-4" /> Send
                </button>
              )}
            </div>
          </div>

          <p className="text-center text-xs text-gray-700 mt-2">
            Groq llama-3.3-70b · FinBERT · LangGraph · yfinance
          </p>
        </div>
      </div>
    </div>
  );
};

export default StockAnalysisPage;
