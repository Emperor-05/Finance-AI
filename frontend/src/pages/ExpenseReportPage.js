import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingUp, TrendingDown, Sparkles, RefreshCw,
  AlertCircle, CheckCircle, ArrowLeft, PlusCircle, ExternalLink,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend,
  ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Sector,
} from "recharts";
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

const PIE_COLORS = [
  "#3b82f6","#8b5cf6","#ec4899","#f59e0b","#10b981",
  "#06b6d4","#f43f5e","#84cc16","#a78bfa","#fb923c","#34d399",
];

// ── Active pie sector ──────────────────────────────────────────────────────────
const renderActiveShape = (props) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle,
          fill, payload, percent, value } = props;
  return (
    <g>
      <text x={cx} y={cy - 12} textAnchor="middle" fill="#fff" fontSize={13} fontWeight={700}>
        {payload.name}
      </text>
      <text x={cx} y={cy + 10} textAnchor="middle" fill="#9ca3af" fontSize={11}>
        {fmtINR(value)}
      </text>
      <text x={cx} y={cy + 26} textAnchor="middle" fill="#60a5fa" fontSize={11}>
        {(percent * 100).toFixed(1)}%
      </text>
      <Sector cx={cx} cy={cy} innerRadius={innerRadius} outerRadius={outerRadius + 8}
        startAngle={startAngle} endAngle={endAngle} fill={fill} />
    </g>
  );
};

// ── Custom bar tooltip ─────────────────────────────────────────────────────────
const BarTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const yours = payload.find(p => p.dataKey === "You");
  const bench = payload.find(p => p.dataKey === "Benchmark");
  const diff  = (yours?.value || 0) - (bench?.value || 0);
  return (
    <div className="bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-xs shadow-xl">
      <p className="text-white font-bold mb-2">{label}</p>
      <p className="text-blue-400">You: {fmtINR(yours?.value)}</p>
      <p className="text-yellow-400">Benchmark: {fmtINR(bench?.value)}</p>
      <p className={`mt-1 font-semibold ${diff > 0 ? "text-red-400" : "text-green-400"}`}>
        {diff > 0 ? "+" : ""}{fmtINR(diff)} vs average
      </p>
    </div>
  );
};

// ── Main ───────────────────────────────────────────────────────────────────────
const ExpenseReportPage = ({ mail }) => {
  const { id }   = useParams();
  const navigate = useNavigate();

  const [user,      setUser]      = useState({ name: "", profile: "" });
  const [report,    setReport]    = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [aiText,    setAiText]    = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOpen,    setAiOpen]    = useState(false);
  const [pieIndex,  setPieIndex]  = useState(0);

  const fetchUser = useCallback(async () => {
    try { const r = await fetch(`${API}auth/me`, { headers: authHeaders() }); if (r.ok) setUser(await r.json()); } catch (_) {}
  }, []);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}expense/report/${id}`, { headers: authHeaders() });
      if (r.ok) {
        const data = await r.json();
        setReport(data);
        if (data.has_ai) fetchAI(false);
      }
    } catch (_) {}
    setLoading(false);
  }, [id]);

  const fetchAI = async (open = true) => {
    if (open) setAiOpen(true);
    setAiLoading(true);
    try {
      const r = await fetch(`${API}expense/ai/${id}`, { headers: authHeaders() });
      if (r.ok) { const d = await r.json(); setAiText(d.analysis); }
    } catch (_) {}
    setAiLoading(false);
  };

  useEffect(() => { fetchUser(); fetchReport(); }, []);

  if (loading) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-gray-400 text-sm">Building your report…</p>
      </div>
    </div>
  );

  if (!report) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="text-center">
        <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
        <p className="text-white font-bold">Could not load report</p>
        <button onClick={() => navigate("/expenses")} className="mt-4 text-blue-400 text-sm hover:underline">
          ← Go back
        </button>
      </div>
    </div>
  );

  const { comparison, insights, pie_data, total_spent, savings, savings_rate, income, month,
          data_sources = [] } = report;

  // Bar chart data
  const barData = comparison.map(c => ({
    name:      c.label.length > 10 ? c.label.slice(0, 10) + "…" : c.label,
    fullName:  c.label,
    You:       Math.round(c.user),
    Benchmark: Math.round(c.benchmark),
    over:      c.diff > 0,
  }));

  // Stat card
  const Stat = ({ label, value, sub, color = "text-white" }) => (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <p className="text-gray-500 text-xs mb-1">{label}</p>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-gray-500 text-xs mt-0.5">{sub}</p>}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950 pb-16">
      <Navbar mail={mail} name={user.name} photo={user.profile} />

      <div className="max-w-4xl mx-auto px-4 pt-20">

        {/* Header */}
        <div className="flex items-center gap-3 py-4 mb-2">
          <button onClick={() => navigate("/expenses")}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-white font-bold text-xl">Expense Report</h1>
            <p className="text-gray-400 text-sm">{fmtMonth(month)}</p>
          </div>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <Stat label="Monthly Income"  value={fmtINR(income)} />
          <Stat label="Total Spent"     value={fmtINR(total_spent)}
            color={total_spent > income * 0.85 ? "text-red-400" : "text-white"} />
          <Stat label="Saved"           value={fmtINR(savings)} color="text-green-400"
            sub={`${savings_rate}% of income`} />
          <Stat label="Savings Rate"    value={`${savings_rate}%`}
            color={savings_rate >= 20 ? "text-green-400" : savings_rate >= 10 ? "text-yellow-400" : "text-red-400"}
            sub={savings_rate >= 20 ? "Excellent!" : savings_rate >= 10 ? "Good, can improve" : "Below recommended"} />
        </div>

        {/* Insights strip */}
        {insights.length > 0 && (
          <div className="mb-6 space-y-2">
            {insights.map((ins, i) => (
              <motion.div key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`flex items-start gap-3 px-4 py-3 rounded-xl border text-sm ${
                  ins.status === "over"
                    ? "bg-red-500/8 border-red-500/25 text-red-300"
                    : "bg-green-500/8 border-green-500/25 text-green-300"
                }`}>
                {ins.status === "over"
                  ? <TrendingUp size={16} className="text-red-400 mt-0.5 shrink-0" />
                  : <CheckCircle size={16} className="text-green-400 mt-0.5 shrink-0" />}
                {ins.message}
              </motion.div>
            ))}
          </div>
        )}

        {/* Bar chart */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 mb-6">
          <h2 className="text-white font-semibold mb-1">Your Spending vs Indian Benchmark</h2>
          <p className="text-gray-500 text-xs mb-5">
            Benchmark from HCES 2022-23 (MOSPI) · adjusted for your city tier and age group
          </p>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={barData} margin={{ top: 5, right: 10, left: 10, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
              <XAxis dataKey="name" angle={-40} textAnchor="end" interval={0}
                tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} height={70} />
              <YAxis tickFormatter={v => `₹${(v/1000).toFixed(0)}k`}
                tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} width={48} />
              <Tooltip content={<BarTooltip />} />
              <Legend wrapperStyle={{ color: "#9ca3af", fontSize: 12, paddingTop: 8 }} />
              <Bar dataKey="You" radius={[4, 4, 0, 0]}
                fill="#3b82f6"
                shape={(props) => {
                  const { x, y, width, height, payload } = props;
                  return <rect x={x} y={y} width={width} height={height}
                    fill={payload.over ? "#f43f5e" : "#22c55e"} rx={4} />;
                }}
              />
              <Bar dataKey="Benchmark" fill="#fbbf24" radius={[4, 4, 0, 0]} opacity={0.7} />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-4 mt-2 justify-center text-xs text-gray-400">
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-red-500 rounded" />Over benchmark</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-green-500 rounded" />Under benchmark</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-yellow-400 rounded opacity-70" />Benchmark</span>
          </div>
        </div>

        {/* Pie chart */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 mb-6">
          <h2 className="text-white font-semibold mb-5">Spending Breakdown</h2>
          <div className="flex flex-col md:flex-row items-center gap-6">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={pie_data} cx="50%" cy="50%"
                  innerRadius={70} outerRadius={110}
                  dataKey="value" nameKey="name"
                  activeIndex={pieIndex}
                  activeShape={renderActiveShape}
                  onMouseEnter={(_, index) => setPieIndex(index)}>
                  {pie_data.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 shrink-0">
              {pie_data.map((d, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-gray-300">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                  {d.name}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Data Sources */}
        {data_sources.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 mb-6">
            <p className="text-gray-400 text-xs uppercase tracking-widest mb-3">Benchmarks based on</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data_sources.map((src, i) => (
                <a key={i} href={src.url} target="_blank" rel="noopener noreferrer"
                  className="flex items-start gap-3 p-3 rounded-xl bg-gray-800 hover:bg-gray-750 border border-gray-700 hover:border-gray-600 transition-all group">
                  <div className="w-7 h-7 rounded-lg bg-blue-600/20 flex items-center justify-center shrink-0 mt-0.5">
                    <ExternalLink size={13} className="text-blue-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-white text-xs font-semibold leading-tight group-hover:text-blue-300 transition-colors">{src.name}</p>
                    <p className="text-gray-500 text-xs mt-0.5 leading-relaxed">{src.what}</p>
                  </div>
                </a>
              ))}
            </div>
            <p className="text-gray-600 text-xs mt-3 text-center">
              All benchmarks are % of monthly income, calculated using authentic published data
            </p>
          </div>
        )}

        {/* AI Analysis */}
        <div className="bg-gradient-to-br from-purple-600/10 to-blue-600/10 border border-purple-500/20 rounded-2xl p-5 mb-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-400" />
              <h2 className="text-white font-semibold">AI Financial Advisor</h2>
            </div>
            {aiText && (
              <button onClick={() => fetchAI(true)} className="text-gray-500 hover:text-white transition-colors">
                <RefreshCw size={14} />
              </button>
            )}
          </div>

          {!aiText && !aiLoading && (
            <div className="text-center py-4">
              <p className="text-gray-400 text-sm mb-4">
                Get personalised savings tips, investment suggestions (SIP, PPF, NPS), and a budget plan based on your actual spending.
              </p>
              <button onClick={() => fetchAI(true)}
                className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-xl text-sm transition-colors">
                Get My Analysis
              </button>
            </div>
          )}

          {aiLoading && (
            <div className="space-y-3 py-2">
              {[80, 60, 90, 55, 75].map((w, i) => (
                <div key={i} className="h-3 bg-gray-700 rounded-full animate-pulse" style={{ width: `${w}%` }} />
              ))}
            </div>
          )}

          {aiText && !aiLoading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap"
              dangerouslySetInnerHTML={{
                __html: aiText
                  .replace(/\*\*(.*?)\*\*/g, "<strong class='text-white'>$1</strong>")
                  .replace(/\n/g, "<br/>"),
              }}
            />
          )}
        </div>

      </div>
    </div>
  );
};

export default ExpenseReportPage;
