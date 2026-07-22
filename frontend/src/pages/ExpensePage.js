import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { PlusCircle, TrendingUp, Wallet, Calendar, ChevronRight } from "lucide-react";
import Cookies from "js-cookie";
import Navbar from "../components/Navbar";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000/api/";

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${Cookies.get("sessionToken")}`,
});

const fmtINR = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n ?? 0);

const fmtMonth = (m) => {
  if (!m) return "";
  const [y, mo] = m.split("-");
  return new Date(y, mo - 1).toLocaleString("en-IN", { month: "long", year: "numeric" });
};

const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const ExpensePage = ({ mail }) => {
  const navigate = useNavigate();
  const [user,    setUser]    = useState({ name: "", profile: "" });
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    try { const r = await fetch(`${API}auth/me`, { headers: authHeaders() }); if (r.ok) setUser(await r.json()); } catch (_) {}
  }, []);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}expense/history`, { headers: authHeaders() });
      if (r.ok) setHistory(await r.json());
    } catch (_) {}
    setLoading(false);
  }, []);

  useEffect(() => { fetchUser(); fetchHistory(); }, []);

  const hasCurrentMonth = history.some(h => h.month === currentMonth());

  const savingsColor = (rate) => {
    const pct = rate * 100;
    if (pct >= 20) return "text-green-400";
    if (pct >= 10) return "text-yellow-400";
    return "text-red-400";
  };

  return (
    <div className="min-h-screen bg-gray-950 pb-16">
      <Navbar mail={mail} name={user.name} photo={user.profile} />

      <div className="max-w-3xl mx-auto px-4 pt-20">

        {/* Header */}
        <div className="py-5 mb-2">
          <h1 className="text-2xl font-bold text-white">Expense Tracker</h1>
          <p className="text-gray-400 text-sm mt-1">
            Track monthly spending · Compare with Indian benchmarks · Get AI advice
          </p>
        </div>

        {/* Add this month CTA */}
        {!hasCurrentMonth && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className="mb-6 bg-gradient-to-br from-blue-600/15 to-purple-600/15 border border-blue-500/25
                       rounded-2xl p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-white font-bold">Log {fmtMonth(currentMonth())}</p>
              <p className="text-gray-400 text-sm mt-0.5">
                You haven't tracked this month yet. Add your expenses to see how you're doing.
              </p>
            </div>
            <button onClick={() => navigate("/expenses/new")}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500
                         text-white font-semibold rounded-xl transition-colors text-sm shrink-0">
              <PlusCircle size={16} /> Add Now
            </button>
          </motion.div>
        )}

        {/* How it works (first time) */}
        {history.length === 0 && !loading && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            {[
              { icon: "📝", title: "Log Expenses",     desc: "Enter your monthly income and spending across 12 Indian categories" },
              { icon: "📊", title: "See Your Report",  desc: "Bar chart compares your spending vs Indian benchmarks for your city & age" },
              { icon: "🤖", title: "Get AI Advice",    desc: "Groq AI gives personalized tips on SIP, PPF, savings and where to cut" },
            ].map(({ icon, title, desc }) => (
              <div key={title} className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
                <div className="text-3xl mb-2">{icon}</div>
                <p className="text-white font-semibold text-sm mb-1">{title}</p>
                <p className="text-gray-500 text-xs">{desc}</p>
              </div>
            ))}
          </div>
        )}

        {/* Monthly history */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="h-24 bg-gray-800 rounded-2xl animate-pulse" />)}
          </div>
        ) : history.length > 0 ? (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-white font-semibold">Monthly History</h2>
              {hasCurrentMonth && (
                <button onClick={() => navigate("/expenses/new")}
                  className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors">
                  <PlusCircle size={14} /> Log new month
                </button>
              )}
            </div>
            <div className="space-y-3">
              {history.map((h, i) => {
                const isThisMonth = h.month === currentMonth();
                const savRate     = h.income > 0 ? (h.savings / h.income) * 100 : 0;
                const spentPct    = h.income > 0 ? (h.total_spent / h.income) * 100 : 0;

                return (
                  <motion.div key={h.id}
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => navigate(`/expenses/report/${h.id}`)}
                    className="bg-gray-900 border border-gray-800 hover:border-gray-600 rounded-2xl p-5
                               cursor-pointer transition-all group">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 bg-blue-600/20 rounded-xl flex items-center justify-center shrink-0">
                          <Calendar className="w-5 h-5 text-blue-400" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-white font-bold">{fmtMonth(h.month)}</p>
                            {isThisMonth && (
                              <span className="text-xs px-2 py-0.5 bg-blue-600/20 text-blue-400 rounded-full">This month</span>
                            )}
                          </div>
                          <p className="text-gray-500 text-xs mt-0.5">Income: {fmtINR(h.income)}</p>
                        </div>
                      </div>
                      <ChevronRight size={18} className="text-gray-600 group-hover:text-gray-400 transition-colors mt-1 shrink-0" />
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-3">
                      <div>
                        <p className="text-gray-500 text-xs mb-1">Spent</p>
                        <p className="text-white font-semibold text-sm">{fmtINR(h.total_spent)}</p>
                        <p className="text-gray-600 text-xs">{spentPct.toFixed(0)}% of income</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs mb-1">Saved</p>
                        <p className={`font-semibold text-sm ${savingsColor(savRate / 100)}`}>{fmtINR(h.savings)}</p>
                        <p className="text-gray-600 text-xs">{savRate.toFixed(0)}% of income</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs mb-1">Savings Rate</p>
                        <p className={`font-bold text-sm ${savingsColor(savRate / 100)}`}>
                          {savRate >= 20 ? "Good" : savRate >= 10 ? "Fair" : "Low"}
                        </p>
                        <p className="text-gray-600 text-xs">Target: 20%+</p>
                      </div>
                    </div>

                    {/* Savings bar */}
                    <div className="mt-3 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full transition-all ${
                        savRate >= 20 ? "bg-green-500" : savRate >= 10 ? "bg-yellow-500" : "bg-red-500"
                      }`} style={{ width: `${Math.min(100, spentPct)}%` }} />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="text-center py-16">
            <div className="text-5xl mb-4">💸</div>
            <p className="text-white font-bold text-lg mb-2">No expense data yet</p>
            <p className="text-gray-400 text-sm mb-6">
              Start by logging this month's expenses to see how your spending compares to Indian averages.
            </p>
            <button onClick={() => navigate("/expenses/new")}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500
                         text-white font-semibold rounded-xl transition-colors mx-auto text-sm">
              <PlusCircle size={16} /> Log My First Month
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExpensePage;
