import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, TrendingUp, TrendingDown, Star, StarOff,
  ShoppingCart, Sparkles, RefreshCw, AlertCircle,
  CheckCircle, Info, BarChart2,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid,
} from "recharts";
import Cookies from "js-cookie";
import Navbar from "../components/Navbar";
import TradeModal from "../components/trading/TradeModal";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000/api/";

const PERIODS = ["1W", "1M", "3M", "6M", "1Y"];

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${Cookies.get("sessionToken")}`,
});

const fmt = (n) =>
  n == null ? "—" :
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

const fmtNum = (n) =>
  n == null ? "—" : new Intl.NumberFormat("en-IN").format(n);

// Custom tooltip for the chart
const ChartTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-xs shadow-xl">
      <p className="text-gray-400 mb-1">{d.date}</p>
      <p className="text-white font-bold">{fmt(d.close)}</p>
      <div className="flex gap-3 mt-1 text-gray-400">
        <span>H: {fmt(d.high)}</span>
        <span>L: {fmt(d.low)}</span>
      </div>
    </div>
  );
};

const StockDetailPage = ({ mail }) => {
  const { symbol } = useParams();
  const navigate   = useNavigate();

  const [user,        setUser]        = useState({ name: "", profile: "" });
  const [stock,       setStock]       = useState(null);
  const [period,      setPeriod]      = useState("3M");
  const [loading,     setLoading]     = useState(true);
  const [chartLoading, setChartLoading] = useState(false);
  const [aiAnalysis,  setAiAnalysis]  = useState(null);
  const [aiLoading,   setAiLoading]   = useState(false);
  const [tradeOpen,   setTradeOpen]   = useState(false);
  const [portfolio,   setPortfolio]   = useState(null);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [wlLoading,   setWlLoading]   = useState(false);

  const fetchUser = useCallback(async () => {
    try {
      const r = await fetch(`${API}auth/me`, { headers: authHeaders() });
      if (r.ok) setUser(await r.json());
    } catch (_) {}
  }, []);

  const fetchPortfolio = useCallback(async () => {
    try {
      const r = await fetch(`${API}trading/portfolio`, { headers: authHeaders() });
      if (r.ok) setPortfolio(await r.json());
    } catch (_) {}
  }, []);

  const fetchWatchlist = useCallback(async () => {
    try {
      const r = await fetch(`${API}trading/watchlist`, { headers: authHeaders() });
      if (r.ok) {
        const list = await r.json();
        setInWatchlist(list.some(s => s.symbol === symbol));
      }
    } catch (_) {}
  }, [symbol]);

  const fetchStock = useCallback(async (p = period, quiet = false) => {
    if (!quiet) setLoading(true);
    else setChartLoading(true);
    try {
      const r = await fetch(`${API}trading/stock/${symbol}/details?period=${p}`, {
        headers: authHeaders(),
      });
      if (r.ok) setStock(await r.json());
    } catch (_) {}
    setLoading(false);
    setChartLoading(false);
  }, [symbol, period]);

  const fetchAI = useCallback(async () => {
    setAiLoading(true);
    setAiAnalysis(null);
    try {
      const r = await fetch(`${API}trading/stock/${symbol}/ai`, { headers: authHeaders() });
      if (r.ok) setAiAnalysis(await r.json());
    } catch (_) {}
    setAiLoading(false);
  }, [symbol]);

  useEffect(() => {
    fetchUser();
    fetchPortfolio();
    fetchWatchlist();
    fetchStock("3M");
    fetchAI();
  }, [symbol]);

  const handlePeriod = (p) => {
    setPeriod(p);
    fetchStock(p, true);
  };

  const handleWatchlist = async () => {
    setWlLoading(true);
    if (inWatchlist) {
      await fetch(`${API}trading/watchlist/${symbol}`, { method: "DELETE", headers: authHeaders() });
      setInWatchlist(false);
    } else {
      await fetch(`${API}trading/watchlist`, {
        method: "POST", headers: authHeaders(),
        body: JSON.stringify({ symbol }),
      });
      setInWatchlist(true);
    }
    setWlLoading(false);
  };

  const handleTrade = async (sym, action, qty) => {
    const r = await fetch(`${API}trading/${action}`, {
      method: "POST", headers: authHeaders(),
      body: JSON.stringify({ symbol: sym, qty }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.detail || "Trade failed");
    fetchPortfolio();
  };

  const isUp    = (stock?.change_pct ?? 0) >= 0;
  const color   = isUp ? "#22c55e" : "#ef4444";
  const owned   = portfolio?.positions?.find(p => p.symbol === symbol);
  const cash    = portfolio?.cash ?? 0;

  // Metric card
  const MetricCard = ({ label, value }) => (
    <div className="bg-gray-800/60 rounded-xl p-3">
      <p className="text-gray-500 text-xs mb-1">{label}</p>
      <p className="text-white font-semibold text-sm">{value ?? "—"}</p>
    </div>
  );

  // Verdict color
  const verdictColor = (v) => {
    if (!v) return "text-gray-400";
    if (v === "BUY") return "text-green-400";
    if (v === "WAIT") return "text-yellow-400";
    return "text-blue-400";
  };

  const riskColor = (r) => {
    if (!r) return "text-gray-400";
    if (r === "Low") return "text-green-400 bg-green-400/10";
    if (r === "High") return "text-red-400 bg-red-400/10";
    return "text-yellow-400 bg-yellow-400/10";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-400 text-sm">Loading {symbol}…</p>
        </div>
      </div>
    );
  }

  if (!stock) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <p className="text-white font-bold">Could not load stock data</p>
          <button onClick={() => navigate(-1)} className="mt-4 text-blue-400 text-sm hover:underline">
            ← Go back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 pb-32">
      <Navbar mail={mail} name={user.name} photo={user.profile} />

      <div className="max-w-3xl mx-auto px-4 pt-20">

        {/* Back + Header */}
        <div className="flex items-center gap-3 py-4">
          <button onClick={() => navigate(-1)}
            className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors">
            <ArrowLeft size={20} />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-white font-bold text-lg leading-tight truncate">{stock.name}</h1>
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <span>{stock.symbol}</span>
              {stock.sector && <><span>·</span><span>{stock.sector}</span></>}
            </div>
          </div>
          <button onClick={handleWatchlist} disabled={wlLoading}
            className="p-2 rounded-lg text-gray-400 hover:text-yellow-400 hover:bg-gray-800 transition-colors">
            {inWatchlist ? <Star size={20} className="text-yellow-400 fill-yellow-400" /> : <Star size={20} />}
          </button>
        </div>

        {/* Price hero */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          className="mb-6">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-4xl font-bold text-white">{fmt(stock.price)}</p>
              <div className={`flex items-center gap-1 mt-1 text-sm font-semibold ${isUp ? "text-green-400" : "text-red-400"}`}>
                {isUp ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                {isUp ? "+" : ""}{fmt(stock.change)} ({isUp ? "+" : ""}{(stock.change_pct).toFixed(2)}%) today
              </div>
            </div>
            {owned && (
              <div className="text-right bg-gray-800 rounded-xl px-4 py-2">
                <p className="text-gray-400 text-xs">Your position</p>
                <p className="text-white font-bold">{owned.qty} shares</p>
                <p className={`text-xs font-semibold ${owned.gain >= 0 ? "text-green-400" : "text-red-400"}`}>
                  {owned.gain >= 0 ? "+" : ""}{fmt(owned.gain)} ({(owned.gain_pct ?? 0).toFixed(2)}%)
                </p>
              </div>
            )}
          </div>
        </motion.div>

        {/* Period selector */}
        <div className="flex gap-1 mb-2">
          {PERIODS.map(p => (
            <button key={p} onClick={() => handlePeriod(p)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                period === p
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white hover:bg-gray-800"
              }`}>
              {p}
            </button>
          ))}
        </div>

        {/* Chart */}
        <div className="relative mb-6 bg-gray-900 border border-gray-800 rounded-2xl p-4">
          {chartLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-900/60 rounded-2xl z-10">
              <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
          {stock.history?.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={stock.history} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={color} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 10 }}
                  tickLine={false} axisLine={false}
                  interval={Math.floor(stock.history.length / 5)} />
                <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false}
                  tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} width={45}
                  domain={["auto", "auto"]} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="close"
                  stroke={color} strokeWidth={2}
                  fill="url(#grad)" dot={false} activeDot={{ r: 4, fill: color }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-60 flex items-center justify-center text-gray-600 text-sm">
              No chart data available
            </div>
          )}
        </div>

        {/* Key metrics */}
        <div className="mb-6">
          <h2 className="text-white font-semibold mb-3 text-sm">Key Metrics</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <MetricCard label="Open"         value={fmt(stock.open)} />
            <MetricCard label="Day High"     value={fmt(stock.day_high)} />
            <MetricCard label="Day Low"      value={fmt(stock.day_low)} />
            <MetricCard label="Prev Close"   value={fmt(stock.prev_close)} />
            <MetricCard label="52W High"     value={fmt(stock.week_52_high)} />
            <MetricCard label="52W Low"      value={fmt(stock.week_52_low)} />
            <MetricCard label="Market Cap"   value={stock.market_cap} />
            <MetricCard label="P/E Ratio"    value={stock.pe_ratio ?? "N/A"} />
            <MetricCard label="Beta"         value={stock.beta ?? "N/A"} />
            <MetricCard label="EPS"          value={stock.eps ? fmt(stock.eps) : "N/A"} />
            <MetricCard label="Div. Yield"   value={stock.dividend_yield ? `${stock.dividend_yield}%` : "N/A"} />
            <MetricCard label="Avg. Volume"  value={fmtNum(stock.avg_volume)} />
          </div>
        </div>

        {/* About */}
        {stock.about && (
          <div className="mb-6 bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <h2 className="text-white font-semibold mb-2 text-sm">About</h2>
            <p className="text-gray-400 text-sm leading-relaxed">{stock.about}</p>
          </div>
        )}

        {/* AI Analysis */}
        <div className="mb-6 bg-gradient-to-br from-purple-600/10 to-blue-600/10 border border-purple-500/20 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-400" />
              <h2 className="text-white font-semibold">AI Analysis</h2>
            </div>
            <button onClick={fetchAI} disabled={aiLoading}
              className="p-1.5 text-gray-400 hover:text-white transition-colors">
              <RefreshCw size={14} className={aiLoading ? "animate-spin" : ""} />
            </button>
          </div>

          {aiLoading && (
            <div className="space-y-3">
              {[80, 60, 90, 70].map((w, i) => (
                <div key={i} className={`h-3 bg-gray-700 rounded-full animate-pulse`} style={{ width: `${w}%` }} />
              ))}
            </div>
          )}

          {!aiLoading && aiAnalysis && !aiAnalysis.error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">

              {/* Summary */}
              {aiAnalysis.summary && (
                <p className="text-gray-300 text-sm">{aiAnalysis.summary}</p>
              )}

              {/* Verdict + Risk */}
              <div className="flex items-center gap-3">
                <div className={`px-4 py-2 rounded-xl font-bold text-sm ${verdictColor(aiAnalysis.verdict)} bg-white/5`}>
                  {aiAnalysis.verdict}
                </div>
                <div className={`px-3 py-2 rounded-xl text-xs font-semibold ${riskColor(aiAnalysis.risk_level)}`}>
                  {aiAnalysis.risk_level} Risk
                </div>
                {aiAnalysis.beginner_friendly && (
                  <span className="px-3 py-2 rounded-xl text-xs font-semibold text-blue-400 bg-blue-400/10">
                    Beginner-friendly
                  </span>
                )}
              </div>

              {aiAnalysis.verdict_reason && (
                <p className="text-gray-300 text-sm">{aiAnalysis.verdict_reason}</p>
              )}

              {/* Pros */}
              <div>
                <p className="text-green-400 text-xs font-semibold mb-2 uppercase tracking-wide">Why it could be good</p>
                <ul className="space-y-1.5">
                  {(aiAnalysis.pros || []).map((p, i) => (
                    <li key={i} className="flex items-start gap-2 text-gray-300 text-sm">
                      <CheckCircle size={14} className="text-green-400 mt-0.5 shrink-0" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Cons */}
              <div>
                <p className="text-red-400 text-xs font-semibold mb-2 uppercase tracking-wide">Risks to consider</p>
                <ul className="space-y-1.5">
                  {(aiAnalysis.cons || []).map((c, i) => (
                    <li key={i} className="flex items-start gap-2 text-gray-300 text-sm">
                      <AlertCircle size={14} className="text-red-400 mt-0.5 shrink-0" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>

              <p className="text-gray-600 text-xs">AI analysis is for learning only — not financial advice.</p>
            </motion.div>
          )}

          {!aiLoading && aiAnalysis?.error && (
            <p className="text-gray-500 text-sm">{aiAnalysis.error}</p>
          )}
        </div>

      </div>

      {/* Sticky bottom action bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-gray-950/90 backdrop-blur-md border-t border-gray-800 px-4 py-4 z-40">
        <div className="max-w-3xl mx-auto flex gap-3">
          {owned ? (
            <>
              <button onClick={() => { setTradeOpen("buy"); }}
                className="flex-1 py-3.5 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl transition-colors text-sm">
                Buy More
              </button>
              <button onClick={() => { setTradeOpen("sell"); }}
                className="flex-1 py-3.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors text-sm">
                Sell
              </button>
            </>
          ) : (
            <button onClick={() => setTradeOpen("buy")}
              className="flex-1 py-3.5 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm">
              <ShoppingCart size={18} />
              Buy with Virtual Money
            </button>
          )}
          <button onClick={handleWatchlist}
            className="px-4 py-3.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl transition-colors">
            {inWatchlist ? <Star size={18} className="text-yellow-400 fill-yellow-400" /> : <Star size={18} />}
          </button>
        </div>
      </div>

      {/* Trade modal */}
      <AnimatePresence>
        {tradeOpen && (
          <TradeModal
            stock={{ ...stock, current_price: stock.price, ...(owned || {}) }}
            action={tradeOpen}
            cash={cash}
            onClose={() => setTradeOpen(false)}
            onTrade={handleTrade}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default StockDetailPage;
