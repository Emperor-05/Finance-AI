import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  PiggyBank, Sparkles, ChevronDown, ChevronUp,
  TrendingUp, Shield, Info, ArrowLeft,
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

const TYPE_BADGE = {
  public:        { label: "Govt Bank",     color: "bg-blue-500/15 text-blue-300 border-blue-500/30" },
  private:       { label: "Private Bank",  color: "bg-purple-500/15 text-purple-300 border-purple-500/30" },
  small_finance: { label: "Small Finance", color: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30" },
  nbfc:          { label: "NBFC",          color: "bg-orange-500/15 text-orange-300 border-orange-500/30" },
};

const TENURE_OPTS = [1, 3, 5];

// ── Rate table row ────────────────────────────────────────────────────────────
const RateRow = ({ bank, isSenior }) => {
  const badge = TYPE_BADGE[bank.type] || TYPE_BADGE.private;
  const key   = isSenior ? "senior" : "general";
  const rates = [`1y_${key}`, `3y_${key}`, `5y_${key}`].map(k => bank[k]);
  const best  = Math.max(...rates);

  return (
    <tr className="border-b border-gray-800 hover:bg-gray-800/40 transition-colors">
      <td className="py-3 px-4">
        <div>
          <p className="text-white font-medium text-sm">{bank.bank}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className={`text-xs px-2 py-0.5 rounded-full border ${badge.color}`}>{badge.label}</span>
            {bank.rated && (
              <span className="text-xs text-gray-500">Rated {bank.rated}</span>
            )}
          </div>
        </div>
      </td>
      {rates.map((r, i) => (
        <td key={i} className="py-3 px-4 text-center">
          <span className={`font-bold text-sm ${r === best ? "text-green-400" : "text-gray-300"}`}>
            {r}%
          </span>
        </td>
      ))}
      <td className="py-3 px-4 text-center">
        {bank.tax_saving
          ? <span className="text-xs text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-0.5 rounded-full">80C</span>
          : <span className="text-gray-600 text-xs">—</span>
        }
      </td>
    </tr>
  );
};

// ── Recommendation card ───────────────────────────────────────────────────────
const RecCard = ({ rec, rank }) => {
  const badge = TYPE_BADGE[rec.type] || TYPE_BADGE.private;
  const isTop = rank === 1;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: rank * 0.07 }}
      className={`relative rounded-2xl border p-5 ${
        isTop
          ? "bg-gradient-to-br from-green-600/15 to-emerald-600/15 border-green-500/30"
          : "bg-gray-900 border-gray-800"
      }`}
    >
      {isTop && (
        <div className="absolute -top-2.5 left-5">
          <span className="text-xs bg-green-500 text-black font-bold px-3 py-0.5 rounded-full">
            Best Pick
          </span>
        </div>
      )}

      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <p className="text-white font-bold">{rec.bank}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className={`text-xs px-2 py-0.5 rounded-full border ${badge.color}`}>{badge.label}</span>
            {rec.rated && <span className="text-gray-500 text-xs">Rated {rec.rated}</span>}
            {rec.is_senior_rate && (
              <span className="text-xs text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 px-2 py-0.5 rounded-full">
                Senior Rate
              </span>
            )}
            {rec.is_tax_saving && (
              <span className="text-xs text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-0.5 rounded-full">
                Tax Saving 80C
              </span>
            )}
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-2xl font-bold text-green-400">{rec.rate}%</p>
          <p className="text-gray-500 text-xs">p.a. · {rec.tenure_years}Y</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="bg-gray-800/50 rounded-xl p-3">
          <p className="text-gray-500 text-xs mb-1">Principal</p>
          <p className="text-white font-bold text-sm">{fmtINR(rec.principal)}</p>
        </div>
        <div className="bg-gray-800/50 rounded-xl p-3">
          <p className="text-gray-500 text-xs mb-1">Interest Earned</p>
          <p className="text-blue-400 font-bold text-sm">{fmtINR(rec.interest_earned)}</p>
        </div>
        <div className="bg-gray-800/50 rounded-xl p-3">
          <p className="text-gray-500 text-xs mb-1">Maturity Amount</p>
          <p className="text-green-400 font-bold text-sm">{fmtINR(rec.maturity_amount)}</p>
        </div>
      </div>
    </motion.div>
  );
};

// ── Main page ─────────────────────────────────────────────────────────────────
const FDPage = ({ mail }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState({ name: "", profile: "" });

  // Rates table
  const [rates,    setRates]    = useState([]);
  const [ratesLoad, setRatesLoad] = useState(true);
  const [isSenior,  setIsSenior]  = useState(false);
  const [showAll,   setShowAll]   = useState(false);

  // Form
  const [age,     setAge]     = useState("");
  const [amount,  setAmount]  = useState("");
  const [tenure,  setTenure]  = useState(3);

  // Results
  const [result,     setResult]     = useState(null);
  const [loading,    setLoading]    = useState(false);
  const [aiText,     setAiText]     = useState("");
  const [error,      setError]      = useState("");

  const fetchUser = useCallback(async () => {
    try {
      const r = await fetch(`${API}auth/me`, { headers: authHeaders() });
      if (r.ok) setUser(await r.json());
    } catch (_) {}
  }, []);

  const fetchRates = useCallback(async () => {
    setRatesLoad(true);
    try {
      const r = await fetch(`${API}recommend/fd/rates`, { headers: authHeaders() });
      if (r.ok) {
        const d = await r.json();
        setRates(d.rates || []);
      }
    } catch (_) {}
    setRatesLoad(false);
  }, []);

  useEffect(() => { fetchUser(); fetchRates(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!age || !amount) return;
    setLoading(true);
    setResult(null);
    setAiText("");
    setError("");

    try {
      const r = await fetch(`${API}recommend/fd`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ age: parseInt(age), amount: parseFloat(amount), tenure_years: tenure }),
      });
      if (!r.ok) throw new Error((await r.json()).detail || "Failed");
      const d = await r.json();
      setResult(d);
      setAiText(d.ai_explanation || "");
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  const displayedRates = showAll ? rates : rates.slice(0, 8);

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
              <PiggyBank className="text-blue-400" size={26} /> Fixed Deposit Recommender
            </h1>
            <p className="text-gray-400 text-sm mt-0.5">
              Compare live FD rates · Get AI recommendation · Calculate maturity
            </p>
          </div>
        </div>

        {/* ── Live Rates Table ─────────────────────────────────────────────── */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl mb-8 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
            <div>
              <h2 className="text-white font-semibold">Live FD Rates</h2>
              <p className="text-gray-500 text-xs mt-0.5">Updated April 2026 · Source: Official bank websites</p>
            </div>
            <button
              onClick={() => setIsSenior(!isSenior)}
              className={`text-xs px-3 py-1.5 rounded-lg border transition-all font-medium ${
                isSenior
                  ? "bg-yellow-500/15 text-yellow-300 border-yellow-500/30"
                  : "bg-gray-800 text-gray-400 border-gray-700 hover:text-white"
              }`}
            >
              {isSenior ? "👴 Senior Citizen Rates" : "Show Senior Rates"}
            </button>
          </div>

          {ratesLoad ? (
            <div className="p-6 space-y-2">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-10 bg-gray-800 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-800">
                      <th className="text-left py-3 px-4 text-gray-500 font-medium">Bank / NBFC</th>
                      <th className="text-center py-3 px-4 text-gray-500 font-medium">1 Year</th>
                      <th className="text-center py-3 px-4 text-gray-500 font-medium">3 Years</th>
                      <th className="text-center py-3 px-4 text-gray-500 font-medium">5 Years</th>
                      <th className="text-center py-3 px-4 text-gray-500 font-medium">Tax Saving</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedRates.map((b, i) => (
                      <RateRow key={i} bank={b} isSenior={isSenior} />
                    ))}
                  </tbody>
                </table>
              </div>
              {rates.length > 8 && (
                <button
                  onClick={() => setShowAll(!showAll)}
                  className="w-full py-3 text-sm text-gray-400 hover:text-white transition-colors flex items-center justify-center gap-1.5 border-t border-gray-800"
                >
                  {showAll ? <><ChevronUp size={15} /> Show less</> : <><ChevronDown size={15} /> Show all {rates.length} banks</>}
                </button>
              )}
            </>
          )}

          {/* DICGC Notice */}
          <div className="px-5 py-3 bg-blue-500/5 border-t border-gray-800 flex items-start gap-2">
            <Shield size={14} className="text-blue-400 mt-0.5 shrink-0" />
            <p className="text-gray-500 text-xs">
              Bank deposits are insured up to <span className="text-blue-300 font-medium">₹5 lakh per bank</span> under DICGC (Deposit Insurance and Credit Guarantee Corporation). NBFCs are not covered.
            </p>
          </div>
        </div>

        {/* ── Recommendation Form ──────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
            <h2 className="text-white font-semibold mb-5 flex items-center gap-2">
              <Sparkles size={18} className="text-purple-400" />
              Get My FD Recommendation
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-gray-400 text-xs mb-1.5 block">Your Age</label>
                <input
                  type="number" min="18" max="100" value={age}
                  onChange={e => setAge(e.target.value)} required
                  placeholder="e.g. 28"
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm
                             focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              <div>
                <label className="text-gray-400 text-xs mb-1.5 block">Investment Amount (₹)</label>
                <input
                  type="number" min="1000" value={amount}
                  onChange={e => setAmount(e.target.value)} required
                  placeholder="e.g. 100000"
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm
                             focus:outline-none focus:border-blue-500 transition-colors"
                />
                {amount && (
                  <p className="text-gray-500 text-xs mt-1">{fmtINR(parseFloat(amount) || 0)}</p>
                )}
                {parseFloat(amount) <= 150000 && parseFloat(amount) > 0 && (
                  <p className="text-green-400 text-xs mt-1 flex items-center gap-1">
                    <Info size={11} /> Eligible for Tax-Saving FD (Section 80C, 5-year lock-in)
                  </p>
                )}
              </div>

              <div>
                <label className="text-gray-400 text-xs mb-1.5 block">Tenure</label>
                <div className="flex gap-2">
                  {TENURE_OPTS.map(t => (
                    <button key={t} type="button" onClick={() => setTenure(t)}
                      className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all ${
                        tenure === t
                          ? "bg-blue-600 text-white border-blue-500"
                          : "bg-gray-800 text-gray-400 border-gray-700 hover:text-white"
                      }`}>
                      {t} Year{t > 1 ? "s" : ""}
                    </button>
                  ))}
                </div>
              </div>

              <button type="submit" disabled={loading}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold
                           rounded-xl transition-colors flex items-center justify-center gap-2 text-sm">
                {loading ? (
                  <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Analysing…</>
                ) : (
                  <><TrendingUp size={16} /> Get Recommendations</>
                )}
              </button>

              {error && <p className="text-red-400 text-xs text-center">{error}</p>}
            </form>
          </div>

          {/* Info panel */}
          <div className="space-y-4">
            {[
              {
                icon: "🏦", title: "Why Fixed Deposits?",
                text: "FDs offer guaranteed returns, capital safety, and no market risk. Ideal for emergency funds, short-term goals, or conservative savers.",
              },
              {
                icon: "💰", title: "Tax-Saving FD (Section 80C)",
                text: "Invest up to ₹1.5 lakh/year for tax deduction. Lock-in: 5 years. Interest is taxable but you save ₹15,000–₹46,800 in tax depending on your slab.",
              },
              {
                icon: "👴", title: "Senior Citizen Benefit",
                text: "If you're 60+, banks offer 0.25–0.50% extra interest. Toggle 'Senior Rates' in the table above to see your rates.",
              },
              {
                icon: "🔒", title: "Safety",
                text: "Bank FDs are insured up to ₹5 lakh per bank under DICGC. For amounts above this, spread across multiple banks.",
              },
            ].map(({ icon, title, text }) => (
              <div key={title} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                <p className="text-white font-semibold text-sm mb-1">{icon} {title}</p>
                <p className="text-gray-500 text-xs leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Results ──────────────────────────────────────────────────────── */}
        <AnimatePresence>
          {result && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
              {/* Context line */}
              <div className="mb-4 flex items-center gap-2">
                <h2 className="text-white font-semibold">Top Recommendations</h2>
                <span className="text-gray-500 text-sm">
                  · Age {result.age} · {fmtINR(result.amount)} · {result.tenure_years} Year{result.tenure_years > 1 ? "s" : ""}
                  {result.is_senior && " · Senior Citizen"}
                  {result.is_tax_saving && " · Tax Saving 80C"}
                </span>
              </div>

              <div className="space-y-4 mb-6">
                {result.top5.map((rec, i) => (
                  <RecCard key={i} rec={rec} rank={i + 1} />
                ))}
              </div>

              {/* AI Explanation */}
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
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
};

export default FDPage;
