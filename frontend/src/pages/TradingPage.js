import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingUp, TrendingDown, Search, Trash2,
  RefreshCw, Star, Clock, BarChart2,
  Eye, RotateCcw, X, BookOpen,
  ChevronRight,
} from "lucide-react";
import Cookies from "js-cookie";
import Navbar from "../components/Navbar";
import TradeModal from "../components/trading/TradeModal";
import AIAdvisorChat from "../components/trading/AIAdvisorChat";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000/api/";
const TABS = ["Market", "Portfolio", "Watchlist", "History", "Learn"];

const fmt = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n ?? 0);
const fmtPct = (n) => `${(n ?? 0) >= 0 ? "+" : ""}${(n ?? 0).toFixed(2)}%`;

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${Cookies.get("sessionToken")}`,
});

const TIPS = [
  { term: "P/E Ratio",   def: "Price-to-Earnings. Tells how much you pay for ₹1 of company profit. Lower = possibly cheaper. Eg: P/E of 20 means you pay ₹20 for ₹1 profit." },
  { term: "Beta",        def: "How wild the stock swings. Beta > 1 = more volatile than market. Beta < 1 = more stable. Good to know before buying." },
  { term: "Market Cap",  def: "Total value of all shares. Large cap = safer, small cap = riskier but can grow faster." },
  { term: "52W High/Low","def": "Highest and lowest price in the past year. Helps you judge if a stock is expensive or a bargain right now." },
  { term: "Dividend",    def: "Extra money some companies pay you just for holding their stock. Like interest on savings, but from a company." },
  { term: "Volume",      def: "How many shares were traded today. High volume = lots of interest. Low volume = be careful buying/selling." },
  { term: "P&L",         def: "Profit & Loss — how much money you've made or lost. Green = winning. Red = losing. In paper trading this is fake money, so use it to learn!" },
];

// ── Reusable stock row ─────────────────────────────────────────────────────────
const StockRow = ({ s, onClick, actions }) => (
  <div className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-800/50 cursor-pointer transition-colors group"
    onClick={onClick}>
    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
      s.change_pct >= 0 ? "bg-green-600/20 text-green-400" : "bg-red-600/20 text-red-400"
    }`}>
      {(s.symbol || "").replace(".NS", "").replace(".BO", "").slice(0, 3)}
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-white text-sm font-semibold truncate">{s.name}</p>
      <p className="text-gray-500 text-xs">{s.symbol}</p>
    </div>
    <div className="text-right shrink-0">
      <p className="text-white text-sm font-bold">{fmt(s.price || s.current_price)}</p>
      <p className={`text-xs font-semibold ${s.change_pct >= 0 ? "text-green-400" : "text-red-400"}`}>
        {fmtPct(s.change_pct)}
      </p>
    </div>
    {actions && <div className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0">{actions}</div>}
  </div>
);

// ── Main ───────────────────────────────────────────────────────────────────────
const TradingPage = ({ mail }) => {
  const navigate = useNavigate();

  const [activeTab,    setActiveTab]    = useState("Market");
  const [portfolio,    setPortfolio]    = useState(null);
  const [watchlist,    setWatchlist]    = useState([]);
  const [history,      setHistory]      = useState([]);
  const [market,       setMarket]       = useState(null);
  const [marketLoading, setMarketLoading] = useState(true);
  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);

  // (AI advisor now lives in AIAdvisorChat component)

  // Trade modal
  const [tradeStock,   setTradeStock]   = useState(null);
  const [tradeAction,  setTradeAction]  = useState("buy");

  // Search
  const [query,        setQuery]        = useState("");
  const [searchRes,    setSearchRes]    = useState([]);
  const [searching,    setSearching]    = useState(false);
  const searchRef  = useRef(null);
  const debounceRef = useRef(null);

  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [user, setUser] = useState({ name: "", profile: "" });

  // ── Fetch helpers ───────────────────────────────────────────────────────────

  const fetchUser = useCallback(async () => {
    try { const r = await fetch(`${API}auth/me`, { headers: authHeaders() }); if (r.ok) setUser(await r.json()); } catch (_) {}
  }, []);

  const fetchPortfolio = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true); else setRefreshing(true);
    try {
      const r = await fetch(`${API}trading/portfolio`, { headers: authHeaders() });
      if (r.ok) setPortfolio(await r.json());
    } catch (_) {}
    setLoading(false); setRefreshing(false);
  }, []);

  const fetchMarket = useCallback(async () => {
    setMarketLoading(true);
    try {
      const r = await fetch(`${API}trading/market/overview`, { headers: authHeaders() });
      if (r.ok) setMarket(await r.json());
    } catch (_) {}
    setMarketLoading(false);
  }, []);

  const fetchWatchlist = useCallback(async () => {
    try { const r = await fetch(`${API}trading/watchlist`, { headers: authHeaders() }); if (r.ok) setWatchlist(await r.json()); } catch (_) {}
  }, []);

  const fetchHistory = useCallback(async () => {
    try { const r = await fetch(`${API}trading/history`, { headers: authHeaders() }); if (r.ok) setHistory(await r.json()); } catch (_) {}
  }, []);


  useEffect(() => {
    fetchUser(); fetchPortfolio(); fetchMarket(); fetchWatchlist(); fetchHistory();
  }, []); // eslint-disable-line

  useEffect(() => {
    if (activeTab === "Watchlist") fetchWatchlist();
    if (activeTab === "History")   fetchHistory();
  }, [activeTab]);

  // Search debounce
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) { setSearchRes([]); return; }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await fetch(`${API}trading/search?q=${encodeURIComponent(query.trim())}`, { headers: authHeaders() });
        if (r.ok) setSearchRes(await r.json());
      } catch (_) {}
      setSearching(false);
    }, 400);
    return () => clearTimeout(debounceRef.current);
  }, [query]);

  useEffect(() => {
    const h = (e) => { if (searchRef.current && !searchRef.current.contains(e.target)) setSearchRes([]); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  // ── Trade handlers ──────────────────────────────────────────────────────────

  const openTrade = (stock, action) => { setTradeStock(stock); setTradeAction(action); };

  const executeTrade = async (symbol, action, qty) => {
    const r = await fetch(`${API}trading/${action}`, {
      method: "POST", headers: authHeaders(),
      body: JSON.stringify({ symbol, qty }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.detail || "Trade failed");
    fetchPortfolio(true); fetchHistory();
  };

  const handleAddWatchlist = async (symbol) => {
    await fetch(`${API}trading/watchlist`, { method: "POST", headers: authHeaders(), body: JSON.stringify({ symbol }) });
    fetchWatchlist();
  };

  const handleRemoveWatchlist = async (symbol) => {
    await fetch(`${API}trading/watchlist/${symbol}`, { method: "DELETE", headers: authHeaders() });
    setWatchlist(prev => prev.filter(s => s.symbol !== symbol));
  };

  const handleReset = async () => {
    await fetch(`${API}trading/reset`, { method: "POST", headers: authHeaders() });
    setShowResetConfirm(false); fetchPortfolio(); fetchHistory();
  };

  // ── Tab renders ─────────────────────────────────────────────────────────────

  const renderMarket = () => (
    <div className="space-y-5">

      {/* AI Advisor chatbot */}
      <AIAdvisorChat />

      {/* Top Gainers */}
      {marketLoading ? (
        <div className="space-y-2">
          {[1,2,3,4,5].map(i => (
            <div key={i} className="h-14 bg-gray-800 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : market && (
        <>
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-white font-semibold text-sm flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-green-400" /> Top Gainers Today
              </h3>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
              {market.gainers.map(s => (
                <div key={s.symbol} className="border-b border-gray-800/50 last:border-0">
                  <StockRow s={s} onClick={() => navigate(`/trading/stock/${s.symbol}`)}
                    actions={
                      <button onClick={e => { e.stopPropagation(); openTrade({ ...s, current_price: s.price }, "buy"); }}
                        className="px-2.5 py-1 bg-green-600/20 hover:bg-green-600/40 text-green-400 rounded-lg text-xs font-semibold transition-colors">
                        Buy
                      </button>
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-white font-semibold text-sm flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-red-400" /> Top Losers Today
              </h3>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
              {market.losers.map(s => (
                <div key={s.symbol} className="border-b border-gray-800/50 last:border-0">
                  <StockRow s={s} onClick={() => navigate(`/trading/stock/${s.symbol}`)}
                    actions={
                      <button onClick={e => { e.stopPropagation(); handleAddWatchlist(s.symbol); }}
                        className="p-1.5 text-gray-500 hover:text-yellow-400 transition-colors">
                        <Star size={14} />
                      </button>
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm mb-2 flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-blue-400" /> All Stocks
            </h3>
            <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
              {market.all.map(s => (
                <div key={s.symbol} className="border-b border-gray-800/50 last:border-0">
                  <StockRow s={s} onClick={() => navigate(`/trading/stock/${s.symbol}`)}
                    actions={
                      <div className="flex gap-1">
                        <button onClick={e => { e.stopPropagation(); handleAddWatchlist(s.symbol); }}
                          className="p-1.5 text-gray-500 hover:text-yellow-400 transition-colors">
                          <Star size={14} />
                        </button>
                        <button onClick={e => { e.stopPropagation(); openTrade({ ...s, current_price: s.price }, "buy"); }}
                          className="px-2.5 py-1 bg-green-600/20 hover:bg-green-600/40 text-green-400 rounded-lg text-xs font-semibold transition-colors">
                          Buy
                        </button>
                      </div>
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );

  const renderPortfolio = () => {
    if (!portfolio) return null;
    const { cash, net_worth, total_invested, total_value, total_gain, total_gain_pct, positions } = portfolio;
    return (
      <div className="space-y-5">
        {/* Net worth */}
        <div className="bg-gradient-to-br from-blue-600/10 to-purple-600/10 border border-blue-500/20 rounded-2xl p-6">
          <p className="text-gray-400 text-sm mb-1">Net Worth</p>
          <p className="text-white font-bold text-4xl mb-2">{fmt(net_worth)}</p>
          <div className={`flex items-center gap-2 text-sm font-semibold ${total_gain >= 0 ? "text-green-400" : "text-red-400"}`}>
            {total_gain >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
            {total_gain >= 0 ? "+" : ""}{fmt(total_gain)} ({fmtPct(total_gain_pct)}) overall
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Cash", value: fmt(cash), color: "text-blue-300" },
            { label: "Invested", value: fmt(total_invested), color: "text-white" },
            { label: "Market Value", value: fmt(total_value), color: total_gain >= 0 ? "text-green-400" : "text-red-400" },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-3">
              <p className="text-gray-500 text-xs mb-1">{label}</p>
              <p className={`text-sm font-bold ${color}`}>{value}</p>
            </div>
          ))}
        </div>

        {/* Holdings */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-white font-semibold text-sm">Holdings ({positions.length})</h3>
            <button onClick={() => setShowResetConfirm(true)}
              className="text-xs text-gray-500 hover:text-red-400 flex items-center gap-1 transition-colors">
              <RotateCcw size={12} /> Reset
            </button>
          </div>
          {positions.length === 0 ? (
            <div className="bg-gray-900 border border-dashed border-gray-700 rounded-2xl p-10 text-center">
              <BarChart2 className="w-10 h-10 text-gray-600 mx-auto mb-3" />
              <p className="text-gray-400 text-sm">No stocks yet — go to Market tab and buy your first!</p>
            </div>
          ) : (
            <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
              {positions.map(pos => (
                <div key={pos.symbol} className="border-b border-gray-800/50 last:border-0 p-4
                  hover:bg-gray-800/40 cursor-pointer transition-colors"
                  onClick={() => navigate(`/trading/stock/${pos.symbol}`)}>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-semibold text-sm truncate">{pos.name}</p>
                      <p className="text-gray-500 text-xs">{pos.symbol} · {pos.qty} shares</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-white font-bold text-sm">{fmt(pos.current_price)}</p>
                      <p className={`text-xs font-semibold ${pos.change_pct >= 0 ? "text-green-400" : "text-red-400"}`}>
                        {fmtPct(pos.change_pct)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex gap-3 text-xs text-gray-500">
                      <span>Avg {fmt(pos.avg_cost)}</span>
                      <span>Value {fmt(pos.current_value)}</span>
                    </div>
                    <span className={`text-xs font-bold ${pos.gain >= 0 ? "text-green-400" : "text-red-400"}`}>
                      {pos.gain >= 0 ? "+" : ""}{fmt(pos.gain)} ({fmtPct(pos.gain_pct)})
                    </span>
                  </div>
                  <div className="flex gap-2 mt-3" onClick={e => e.stopPropagation()}>
                    <button onClick={() => openTrade(pos, "buy")}
                      className="flex-1 py-1.5 text-xs font-semibold bg-green-600/15 hover:bg-green-600/30 text-green-400 rounded-lg transition-colors">
                      Buy More
                    </button>
                    <button onClick={() => openTrade(pos, "sell")}
                      className="flex-1 py-1.5 text-xs font-semibold bg-red-600/15 hover:bg-red-600/30 text-red-400 rounded-lg transition-colors">
                      Sell
                    </button>
                    <button onClick={() => {
                        sessionStorage.setItem("prefillQuery", `Full analysis of ${pos.name}`);
                        navigate("/stocks");
                      }}
                      className="px-3 py-1.5 text-xs font-semibold bg-purple-600/15 hover:bg-purple-600/30 text-purple-400 rounded-lg transition-colors shrink-0">
                      Ask AI
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderWatchlist = () => (
    <div className="space-y-2">
      {watchlist.length === 0 ? (
        <div className="bg-gray-900 border border-dashed border-gray-700 rounded-2xl p-10 text-center">
          <Eye className="w-10 h-10 text-gray-600 mx-auto mb-3" />
          <p className="text-gray-400 text-sm">Watchlist empty — star stocks from Market tab to track them</p>
        </div>
      ) : (
        <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
          {watchlist.map(s => (
            <div key={s.symbol} className="border-b border-gray-800/50 last:border-0">
              <StockRow s={s} onClick={() => navigate(`/trading/stock/${s.symbol}`)}
                actions={
                  <div className="flex gap-2">
                    <button onClick={e => { e.stopPropagation(); openTrade({ ...s, current_price: s.price }, "buy"); }}
                      className="px-2.5 py-1 bg-green-600/20 hover:bg-green-600/40 text-green-400 rounded-lg text-xs font-semibold">
                      Buy
                    </button>
                    <button onClick={e => { e.stopPropagation(); handleRemoveWatchlist(s.symbol); }}
                      className="p-1.5 text-gray-600 hover:text-red-400 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                }
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderHistory = () => (
    <div className="space-y-2">
      {history.length === 0 ? (
        <div className="bg-gray-900 border border-dashed border-gray-700 rounded-2xl p-10 text-center">
          <Clock className="w-10 h-10 text-gray-600 mx-auto mb-3" />
          <p className="text-gray-400 text-sm">No trades yet — buy your first stock from the Market tab!</p>
        </div>
      ) : (
        <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
          {history.map((t, i) => (
            <div key={i} className="flex items-center gap-3 p-4 border-b border-gray-800/50 last:border-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                t.action === "buy" ? "bg-green-600/20" : "bg-red-600/20"
              }`}>
                {t.action === "buy"
                  ? <TrendingUp size={16} className="text-green-400" />
                  : <TrendingDown size={16} className="text-red-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-semibold">{t.name || t.symbol}</p>
                <p className="text-gray-500 text-xs">
                  {t.action === "buy" ? "Bought" : "Sold"} {t.qty} @ {fmt(t.price)}
                </p>
                <p className="text-gray-600 text-xs">
                  {new Date(t.timestamp).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
              <p className={`font-bold text-sm shrink-0 ${t.action === "buy" ? "text-red-400" : "text-green-400"}`}>
                {t.action === "buy" ? "−" : "+"}{fmt(t.total)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderLearn = () => (
    <div className="space-y-4">
      <div className="bg-blue-600/10 border border-blue-500/20 rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <BookOpen className="w-5 h-5 text-blue-400" />
          <h3 className="text-white font-bold">How Paper Trading Works</h3>
        </div>
        <p className="text-gray-300 text-sm leading-relaxed">
          You start with <strong className="text-white">₹10,00,000</strong> of virtual money.
          Browse real NSE stocks, check live charts and AI analysis, buy/sell — but with zero real risk.
          Watch how your decisions play out. <strong className="text-white">Real data. Zero money. Real learning.</strong>
        </p>
      </div>

      <h3 className="text-white font-semibold text-sm">Key Terms Explained</h3>
      <div className="space-y-2">
        {TIPS.map(({ term, def }) => (
          <div key={term} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-blue-400 font-semibold text-sm mb-1">{term}</p>
            <p className="text-gray-400 text-sm">{def}</p>
          </div>
        ))}
      </div>

      <div className="bg-purple-600/10 border border-purple-500/20 rounded-2xl p-5">
        <h3 className="text-white font-bold mb-3">Beginner Strategy</h3>
        <ol className="text-gray-300 text-sm space-y-2 list-none">
          {[
            "Go to Market tab → click any stock you've heard of",
            "Read the chart and AI analysis on the stock page",
            "If it looks good, hit Buy with 1-5 shares",
            "Check Portfolio tab next day — did it go up or down?",
            "Ask the AI Finance Coach why it moved",
            "Repeat until you understand the pattern",
          ].map((s, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="w-5 h-5 bg-purple-600/30 text-purple-400 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                {i+1}
              </span>
              {s}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950">
      <Navbar mail={mail} name={user.name} photo={user.profile} />

      <div className="max-w-3xl mx-auto px-4 pt-20 pb-20">

        {/* Header */}
        <div className="flex items-center justify-between py-4 mb-2">
          <div>
            <h1 className="text-xl font-bold text-white">Paper Trading</h1>
            <p className="text-gray-500 text-xs mt-0.5">Real NSE prices · ₹10L virtual money · Zero risk</p>
          </div>
          <button onClick={() => { fetchPortfolio(true); fetchMarket(); }}
            className={`p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-all ${refreshing ? "animate-spin" : ""}`}>
            <RefreshCw size={17} />
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-4" ref={searchRef}>
          <div className="flex items-center gap-3 bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 focus-within:border-blue-500 transition-colors">
            <Search className="w-4 h-4 text-gray-500 shrink-0" />
            <input value={query} onChange={e => setQuery(e.target.value)}
              placeholder="Search any stock — Reliance, HDFC, Infosys…"
              className="flex-1 bg-transparent text-white text-sm placeholder-gray-500 focus:outline-none"
            />
            {searching && <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin shrink-0" />}
            {query && !searching && (
              <button onClick={() => { setQuery(""); setSearchRes([]); }} className="text-gray-500 hover:text-white">
                <X size={16} />
              </button>
            )}
          </div>
          <AnimatePresence>
            {searchRes.length > 0 && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="absolute top-full left-0 right-0 mt-2 bg-gray-900 border border-gray-700 rounded-xl overflow-hidden shadow-2xl z-30">
                {searchRes.map(s => (
                  <div key={s.symbol}
                    className="flex items-center px-4 py-3 hover:bg-gray-800 border-b border-gray-800/50 last:border-0 cursor-pointer group"
                    onClick={() => { navigate(`/trading/stock/${s.symbol}`); setSearchRes([]); setQuery(""); }}>
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm font-medium">{s.name}</p>
                      <p className="text-gray-500 text-xs">{s.symbol} · {s.exchange}</p>
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={e => { e.stopPropagation(); handleAddWatchlist(s.symbol); setSearchRes([]); setQuery(""); }}
                        className="p-1.5 text-gray-400 hover:text-yellow-400 transition-colors">
                        <Star size={14} />
                      </button>
                      <ChevronRight size={16} className="text-gray-600 mt-0.5" />
                    </div>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-gray-900 p-1 rounded-xl mb-5 overflow-x-auto">
          {TABS.map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`flex-shrink-0 px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === tab ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"
              }`}>
              {tab}
            </button>
          ))}
        </div>

        {/* Content */}
        {loading && activeTab !== "Market" ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-500 text-sm">Loading…</p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={activeTab}
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}>
              {activeTab === "Market"    && renderMarket()}
              {activeTab === "Portfolio" && renderPortfolio()}
              {activeTab === "Watchlist" && renderWatchlist()}
              {activeTab === "History"   && renderHistory()}
              {activeTab === "Learn"     && renderLearn()}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {/* Trade modal */}
      <AnimatePresence>
        {tradeStock && (
          <TradeModal stock={tradeStock} action={tradeAction} cash={portfolio?.cash ?? 0}
            onClose={() => setTradeStock(null)} onTrade={executeTrade} />
        )}
      </AnimatePresence>

      {/* Reset confirm */}
      <AnimatePresence>
        {showResetConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              className="bg-gray-900 border border-gray-700 rounded-2xl p-6 max-w-sm w-full">
              <h3 className="text-white font-bold mb-2">Reset Portfolio?</h3>
              <p className="text-gray-400 text-sm mb-5">
                Clears all positions + trade history and resets to <strong className="text-white">₹10,00,000</strong>. Cannot be undone.
              </p>
              <div className="flex gap-3">
                <button onClick={() => setShowResetConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl bg-gray-800 text-gray-300 font-semibold text-sm">Cancel</button>
                <button onClick={handleReset}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-sm">Reset</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TradingPage;
