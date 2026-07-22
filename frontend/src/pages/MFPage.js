import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingUp, Sparkles, RefreshCw, ArrowLeft,
  BarChart2, AlertTriangle, Filter,
} from "lucide-react";
import Cookies from "js-cookie";
import Navbar from "../components/Navbar";
import { useNavigate } from "react-router-dom";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000/api/";

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${Cookies.get("sessionToken")}`,
});

const fmtINR = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n ?? 0);

const RISK_META = {
  low:      { label: "Low",      color: "text-green-400",  bg: "bg-green-500/10 border-green-500/25",  dot: "bg-green-500" },
  moderate: { label: "Moderate", color: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/25", dot: "bg-yellow-500" },
  high:     { label: "High",     color: "text-red-400",    bg: "bg-red-500/10 border-red-500/25",       dot: "bg-red-500" },
};

const HORIZON_OPTS = [3, 5, 7, 10];

// ── Return badge ──────────────────────────────────────────────────────────────
const ReturnBadge = ({ label, value }) => {
  if (value == null) return (
    <div className="text-center">
      <p className="text-gray-600 text-xs">{label}</p>
      <p className="text-gray-600 text-sm font-bold">—</p>
    </div>
  );
  const color = value >= 15 ? "text-green-400" : value >= 10 ? "text-yellow-400" : value >= 0 ? "text-gray-300" : "text-red-400";
  return (
    <div className="text-center">
      <p className="text-gray-500 text-xs mb-0.5">{label}</p>
      <p className={`text-sm font-bold ${color}`}>{value > 0 ? "+" : ""}{value}%</p>
    </div>
  );
};

// ── Fund card ─────────────────────────────────────────────────────────────────
const FundCard = ({ fund, isTop, rank, monthSIP }) => {
  const risk = RISK_META[fund.risk] || RISK_META.moderate;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: (rank - 1) * 0.06 }}
      className={`relative rounded-2xl border p-5 ${
        isTop
          ? "bg-gradient-to-br from-blue-600/15 to-purple-600/15 border-blue-500/30"
          : "bg-gray-900 border-gray-800"
      }`}
    >
      {isTop && (
        <div className="absolute -top-2.5 left-5">
          <span className="text-xs bg-blue-500 text-white font-bold px-3 py-0.5 rounded-full">
            Top Pick
          </span>
        </div>
      )}

      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <p className="text-white font-bold leading-tight">{fund.short}</p>
          <p className="text-gray-500 text-xs mt-0.5 truncate">{fund.house}</p>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            <span className="text-xs text-gray-400 bg-gray-800 px-2 py-0.5 rounded-md">{fund.category}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full border flex items-center gap-1 ${risk.bg}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${risk.dot}`} />
              <span className={risk.color}>{risk.label} Risk</span>
            </span>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-white font-bold text-lg">₹{fund.nav?.toFixed(2)}</p>
          <p className="text-gray-500 text-xs">NAV · {fund.nav_date}</p>
        </div>
      </div>

      {/* Returns row */}
      <div className="grid grid-cols-3 gap-2 bg-gray-800/50 rounded-xl p-3 mb-4">
        <ReturnBadge label="1 Year" value={fund.return_1y} />
        <ReturnBadge label="3 Years" value={fund.return_3y} />
        <ReturnBadge label="5 Years" value={fund.return_5y} />
      </div>

      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>Min SIP: <span className="text-gray-300 font-medium">{fmtINR(fund.min_sip)}/mo</span></span>
        <span className="text-gray-600 max-w-[55%] text-right leading-relaxed line-clamp-2">{fund.description}</span>
      </div>
    </motion.div>
  );
};

// ── Funds table (all funds browse mode) ──────────────────────────────────────
const FundRow = ({ fund }) => {
  const risk = RISK_META[fund.risk] || RISK_META.moderate;
  const ret  = fund.return_3y ?? fund.return_1y;
  const retColor = ret >= 15 ? "text-green-400" : ret >= 10 ? "text-yellow-400" : "text-gray-300";

  return (
    <tr className="border-b border-gray-800 hover:bg-gray-800/40 transition-colors">
      <td className="py-3 px-4">
        <p className="text-white font-medium text-sm">{fund.short}</p>
        <p className="text-gray-500 text-xs">{fund.house}</p>
      </td>
      <td className="py-3 px-4 text-center">
        <span className="text-xs text-gray-400 bg-gray-800 px-2 py-0.5 rounded-md">{fund.category}</span>
      </td>
      <td className="py-3 px-4 text-center">
        <span className={`text-xs px-2 py-0.5 rounded-full border flex items-center gap-1 justify-center ${risk.bg}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${risk.dot}`} />
          <span className={risk.color}>{risk.label}</span>
        </span>
      </td>
      <td className="py-3 px-4 text-center text-gray-300 text-sm font-medium">
        {fund.return_1y != null ? `${fund.return_1y > 0 ? "+" : ""}${fund.return_1y}%` : "—"}
      </td>
      <td className="py-3 px-4 text-center">
        <span className={`text-sm font-bold ${retColor}`}>
          {fund.return_3y != null ? `${fund.return_3y > 0 ? "+" : ""}${fund.return_3y}%` : "—"}
        </span>
      </td>
      <td className="py-3 px-4 text-center text-gray-300 text-sm font-medium">
        {fund.return_5y != null ? `${fund.return_5y > 0 ? "+" : ""}${fund.return_5y}%` : "—"}
      </td>
      <td className="py-3 px-4 text-center text-gray-300 text-sm">
        ₹{fund.nav?.toFixed(2)}
      </td>
    </tr>
  );
};

// ── Main page ─────────────────────────────────────────────────────────────────
const MFPage = ({ mail }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState({ name: "", profile: "" });

  // All funds
  const [funds,     setFunds]     = useState([]);
  const [fundsLoad, setFundsLoad] = useState(true);
  const [riskFilter,setRiskFilter]= useState("all");

  // Form
  const [age,     setAge]     = useState("");
  const [risk,    setRisk]    = useState("moderate");
  const [sip,     setSip]     = useState("");
  const [horizon, setHorizon] = useState(5);

  // Results
  const [result,  setResult]  = useState(null);
  const [loading, setLoading] = useState(false);
  const [aiText,  setAiText]  = useState("");
  const [error,   setError]   = useState("");

  // Browse tab
  const [tab, setTab] = useState("browse");   // "browse" | "recommend"

  const fetchUser = useCallback(async () => {
    try {
      const r = await fetch(`${API}auth/me`, { headers: authHeaders() });
      if (r.ok) setUser(await r.json());
    } catch (_) {}
  }, []);

  const fetchFunds = useCallback(async () => {
    setFundsLoad(true);
    try {
      const r = await fetch(`${API}recommend/mf/funds`, { headers: authHeaders() });
      if (r.ok) {
        const d = await r.json();
        setFunds(d.funds || []);
      }
    } catch (_) {}
    setFundsLoad(false);
  }, []);

  useEffect(() => { fetchUser(); fetchFunds(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!age || !sip) return;
    setLoading(true);
    setResult(null);
    setAiText("");
    setError("");

    try {
      const r = await fetch(`${API}recommend/mf`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          age: parseInt(age),
          risk,
          monthly_sip: parseFloat(sip),
          horizon_years: horizon,
        }),
      });
      if (!r.ok) throw new Error((await r.json()).detail || "Failed");
      const d = await r.json();
      setResult(d);
      setAiText(d.ai_explanation || "");
      setTab("recommend");
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  const filteredFunds = riskFilter === "all" ? funds : funds.filter(f => f.risk === riskFilter);

  // Estimated SIP corpus
  const estimatedCorpus = (sip && horizon)
    ? (() => {
        const monthly = parseFloat(sip) || 0;
        const rate    = 0.12 / 12;
        const n       = horizon * 12;
        return Math.round(monthly * (((1 + rate) ** n - 1) / rate) * (1 + rate));
      })()
    : null;

  return (
    <div className="min-h-screen bg-gray-950 pb-16">
      <Navbar mail={mail} name={user.name} photo={user.profile} />

      <div className="max-w-5xl mx-auto px-4 pt-20">

        {/* Header */}
        <div className="flex items-center gap-3 py-5 mb-2">
          <button onClick={() => navigate("/home")}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-white font-bold text-2xl flex items-center gap-2">
              <BarChart2 className="text-purple-400" size={26} /> Mutual Fund Recommender
            </h1>
            <p className="text-gray-400 text-sm mt-0.5">
              Real-time NAV from AMFI · AI-powered fund matching · SIP calculator
            </p>
          </div>
          <button onClick={fetchFunds}
            className="ml-auto p-2 text-gray-500 hover:text-white hover:bg-gray-800 rounded-lg transition-colors">
            <RefreshCw size={16} className={fundsLoad ? "animate-spin" : ""} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1 mb-6 max-w-xs">
          {["browse", "recommend"].map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all capitalize ${
                tab === t ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"
              }`}>
              {t === "browse" ? "Browse Funds" : "Get Recommendation"}
            </button>
          ))}
        </div>

        {/* ── Browse Tab ───────────────────────────────────────────────────── */}
        {tab === "browse" && (
          <div>
            {/* Risk filter */}
            <div className="flex items-center gap-2 mb-4">
              <Filter size={14} className="text-gray-500" />
              <span className="text-gray-500 text-xs">Filter by risk:</span>
              {["all", "low", "moderate", "high"].map(r => (
                <button key={r} onClick={() => setRiskFilter(r)}
                  className={`text-xs px-3 py-1.5 rounded-lg border transition-all capitalize font-medium ${
                    riskFilter === r
                      ? "bg-blue-600 text-white border-blue-500"
                      : "bg-gray-800 text-gray-400 border-gray-700 hover:text-white"
                  }`}>
                  {r === "all" ? "All" : RISK_META[r]?.label}
                </button>
              ))}
              <span className="ml-auto text-gray-600 text-xs">
                {fundsLoad ? "Loading…" : `${filteredFunds.length} funds · Live NAV from AMFI`}
              </span>
            </div>

            {fundsLoad ? (
              <div className="space-y-2">
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="h-12 bg-gray-800 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-800">
                        <th className="text-left py-3 px-4 text-gray-500 font-medium">Fund</th>
                        <th className="text-center py-3 px-4 text-gray-500 font-medium">Category</th>
                        <th className="text-center py-3 px-4 text-gray-500 font-medium">Risk</th>
                        <th className="text-center py-3 px-4 text-gray-500 font-medium">1Y Returns</th>
                        <th className="text-center py-3 px-4 text-gray-500 font-medium">3Y Returns</th>
                        <th className="text-center py-3 px-4 text-gray-500 font-medium">5Y Returns</th>
                        <th className="text-center py-3 px-4 text-gray-500 font-medium">NAV</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFunds.map((f, i) => <FundRow key={i} fund={f} />)}
                    </tbody>
                  </table>
                </div>
                <div className="px-5 py-3 border-t border-gray-800 flex items-center gap-2">
                  <AlertTriangle size={13} className="text-yellow-500 shrink-0" />
                  <p className="text-gray-600 text-xs">
                    Returns are CAGR calculated from live NAV history (mfapi.in · AMFI data). Past returns do not guarantee future performance. Consult a SEBI-registered advisor before investing.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Recommend Tab ────────────────────────────────────────────────── */}
        {tab === "recommend" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Form */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <h2 className="text-white font-semibold mb-5 flex items-center gap-2">
                <Sparkles size={18} className="text-purple-400" />
                Find Funds for Me
              </h2>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-gray-400 text-xs mb-1.5 block">Your Age</label>
                  <input
                    type="number" min="18" max="80" value={age}
                    onChange={e => setAge(e.target.value)} required
                    placeholder="e.g. 26"
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm
                               focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="text-gray-400 text-xs mb-1.5 block">Risk Appetite</label>
                  <div className="grid grid-cols-3 gap-2">
                    {["low", "moderate", "high"].map(r => {
                      const meta = RISK_META[r];
                      return (
                        <button key={r} type="button" onClick={() => setRisk(r)}
                          className={`py-2.5 rounded-xl text-sm font-medium border transition-all capitalize ${
                            risk === r
                              ? `${meta.bg} ${meta.color}`
                              : "bg-gray-800 text-gray-400 border-gray-700 hover:text-white"
                          }`}>
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-gray-600 text-xs mt-1.5">
                    {risk === "low" && "Large cap funds — stable, lower volatility"}
                    {risk === "moderate" && "Flexi cap funds — balanced growth and stability"}
                    {risk === "high" && "Mid/small cap — high potential, higher volatility"}
                  </p>
                </div>

                <div>
                  <label className="text-gray-400 text-xs mb-1.5 block">Monthly SIP Amount (₹)</label>
                  <input
                    type="number" min="500" value={sip}
                    onChange={e => setSip(e.target.value)} required
                    placeholder="e.g. 5000"
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm
                               focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="text-gray-400 text-xs mb-1.5 block">Investment Horizon</label>
                  <div className="flex gap-2">
                    {HORIZON_OPTS.map(h => (
                      <button key={h} type="button" onClick={() => setHorizon(h)}
                        className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all ${
                          horizon === h
                            ? "bg-purple-600 text-white border-purple-500"
                            : "bg-gray-800 text-gray-400 border-gray-700 hover:text-white"
                        }`}>
                        {h}Y
                      </button>
                    ))}
                  </div>
                </div>

                {/* SIP estimator */}
                {estimatedCorpus && (
                  <div className="bg-gradient-to-br from-green-600/10 to-emerald-600/10 border border-green-500/20 rounded-xl p-3">
                    <p className="text-gray-400 text-xs">Estimated corpus at 12% CAGR</p>
                    <p className="text-green-400 font-bold text-lg">{fmtINR(estimatedCorpus)}</p>
                    <p className="text-gray-600 text-xs mt-0.5">
                      Total invested: {fmtINR(parseFloat(sip) * 12 * horizon)} · Gain: {fmtINR(estimatedCorpus - parseFloat(sip) * 12 * horizon)}
                    </p>
                  </div>
                )}

                <button type="submit" disabled={loading}
                  className="w-full py-3 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-semibold
                             rounded-xl transition-colors flex items-center justify-center gap-2 text-sm">
                  {loading ? (
                    <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Matching funds…</>
                  ) : (
                    <><TrendingUp size={16} /> Get My Recommendations</>
                  )}
                </button>

                {error && <p className="text-red-400 text-xs text-center">{error}</p>}
              </form>
            </div>

            {/* Results or info */}
            <div className="space-y-4">
              {result ? (
                <>
                  <div className="flex items-center gap-2 mb-1">
                    <h2 className="text-white font-semibold">Top Picks for You</h2>
                    <span className="text-gray-500 text-sm">
                      · Age {result.age} · {RISK_META[result.risk]?.label} risk · {result.horizon_years}Y
                    </span>
                  </div>
                  {result.top5.map((f, i) => (
                    <FundCard key={i} fund={f} rank={i + 1} isTop={i === 0} monthSIP={result.monthly_sip} />
                  ))}
                  {aiText && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="bg-gradient-to-br from-purple-600/10 to-blue-600/10 border border-purple-500/20 rounded-2xl p-5"
                    >
                      <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="text-purple-400" size={18} />
                        <h3 className="text-white font-semibold">AI Analysis</h3>
                      </div>
                      <p className="text-gray-300 text-sm leading-relaxed">{aiText}</p>
                    </motion.div>
                  )}
                </>
              ) : (
                <>
                  {[
                    {
                      icon: "📊", title: "What is a Mutual Fund?",
                      text: "A mutual fund pools money from many investors to buy stocks, bonds, or other securities. A professional fund manager handles the portfolio.",
                    },
                    {
                      icon: "💳", title: "SIP — Systematic Investment Plan",
                      text: "Invest a fixed amount monthly (as low as ₹100). Rupee cost averaging reduces risk. SIPs are ideal for salaried individuals.",
                    },
                    {
                      icon: "📈", title: "CAGR — Compound Annual Growth Rate",
                      text: "Returns shown are CAGR calculated from live NAV history fetched from AMFI. Past performance doesn't guarantee future returns.",
                    },
                    {
                      icon: "🛡️", title: "ELSS — Tax Saving",
                      text: "Equity Linked Savings Scheme funds offer 80C deduction up to ₹1.5L. Lowest lock-in (3 years) among 80C options.",
                    },
                  ].map(({ icon, title, text }) => (
                    <div key={title} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                      <p className="text-white font-semibold text-sm mb-1">{icon} {title}</p>
                      <p className="text-gray-500 text-xs leading-relaxed">{text}</p>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default MFPage;
