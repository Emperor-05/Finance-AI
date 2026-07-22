import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Bot, TrendingUp, Wallet, PiggyBank, BarChart2, Zap } from "lucide-react";
import Navbar from "../components/Navbar";
import axios from "axios";
import Cookies from "js-cookie";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000/api/";

const QUICK = [
  "Analyse RELIANCE",
  "Is TCS undervalued?",
  "Best momentum stocks today",
  "Technical signal for HDFCBANK",
  "Sentiment report for TATAMOTORS",
];

const FEATURES = [
  {
    icon: "📊",
    emoji_bg: "from-blue-500/20 to-indigo-500/20",
    border: "border-blue-500/20 hover:border-blue-400/40",
    glow: "hover:shadow-[0_0_30px_rgba(59,130,246,0.12)]",
    badge: { label: "AI · Multi-Agent", color: "bg-blue-500/15 text-blue-300 border-blue-500/25" },
    title: "AI Stock Analyst",
    desc: "Full technical, fundamental & sentiment analysis on any NSE/BSE or global stock — powered by LangGraph + FinBERT.",
    cta: "Open Analyst",
    ctaStyle: "bg-blue-600 hover:bg-blue-500",
    path: "/stocks",
    icon_component: TrendingUp,
    delay: 0.05,
  },
  {
    icon: "🎙️",
    emoji_bg: "from-purple-500/20 to-pink-500/20",
    border: "border-purple-500/20 hover:border-purple-400/40",
    glow: "hover:shadow-[0_0_30px_rgba(139,92,246,0.12)]",
    badge: { label: "Voice + Text", color: "bg-purple-500/15 text-purple-300 border-purple-500/25" },
    title: "AI Finance Coach",
    desc: "Talk live with a personalised AI coach — voice + text sessions, portfolio feedback, and investment guidance.",
    cta: "Start Session",
    ctaStyle: "bg-purple-600 hover:bg-purple-500",
    path: "/meeting-setup",
    icon_component: Bot,
    delay: 0.1,
  },
  {
    icon: "📈",
    emoji_bg: "from-emerald-500/20 to-green-500/20",
    border: "border-emerald-500/20 hover:border-emerald-400/40",
    glow: "hover:shadow-[0_0_30px_rgba(16,185,129,0.12)]",
    badge: { label: "₹10L Virtual Money", color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25" },
    title: "Paper Trading",
    desc: "Trade real NSE/BSE stocks risk-free with ₹10 lakh virtual capital. Live prices, AI advisor, portfolio analytics.",
    cta: "Start Trading",
    ctaStyle: "bg-emerald-600 hover:bg-emerald-500",
    path: "/trading",
    icon_component: BarChart2,
    delay: 0.15,
  },
  {
    icon: "💸",
    emoji_bg: "from-orange-500/20 to-amber-500/20",
    border: "border-orange-500/20 hover:border-orange-400/40",
    glow: "hover:shadow-[0_0_30px_rgba(249,115,22,0.12)]",
    badge: { label: "HCES 2022-23 Data", color: "bg-orange-500/15 text-orange-300 border-orange-500/25" },
    title: "Expense Tracker",
    desc: "Log monthly spending, compare vs Indian city benchmarks (HCES 2022-23), and get AI-powered savings advice.",
    cta: "Track Expenses",
    ctaStyle: "bg-orange-600 hover:bg-orange-500",
    path: "/expenses",
    icon_component: Wallet,
    delay: 0.2,
  },
  {
    icon: "🏦",
    emoji_bg: "from-cyan-500/20 to-sky-500/20",
    border: "border-cyan-500/20 hover:border-cyan-400/40",
    glow: "hover:shadow-[0_0_30px_rgba(6,182,212,0.12)]",
    badge: { label: "Live · April 2026", color: "bg-cyan-500/15 text-cyan-300 border-cyan-500/25" },
    title: "FD Recommender",
    desc: "Compare live FD rates from 15 banks & NBFCs. Tax-saving 80C, senior citizen rates, AI maturity analysis.",
    cta: "Compare FD Rates",
    ctaStyle: "bg-cyan-600 hover:bg-cyan-500",
    path: "/fd",
    icon_component: PiggyBank,
    delay: 0.25,
  },
  {
    icon: "📉",
    emoji_bg: "from-violet-500/20 to-indigo-500/20",
    border: "border-violet-500/20 hover:border-violet-400/40",
    glow: "hover:shadow-[0_0_30px_rgba(124,58,237,0.12)]",
    badge: { label: "Real-time AMFI NAV", color: "bg-violet-500/15 text-violet-300 border-violet-500/25" },
    title: "Mutual Funds",
    desc: "Real-time NAV from AMFI · 1Y/3Y/5Y CAGR returns · SIP corpus calculator · AI fund matching by risk profile.",
    cta: "Explore Funds",
    ctaStyle: "bg-violet-600 hover:bg-violet-500",
    path: "/mf",
    icon_component: BarChart2,
    delay: 0.3,
  },
];

const HomePage = ({ mail }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState({ name: "", profile: "" });

  useEffect(() => {
    const token = Cookies.get("sessionToken");
    if (!mail || !token) return;
    axios.get(`${API}auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => setUser(r.data))
      .catch(() => {});
  }, [mail]);

  const goAnalyst = (query) => {
    if (query) sessionStorage.setItem("prefillQuery", query);
    navigate("/stocks");
  };

  const firstName = user.name?.split(" ")[0] || mail?.split("@")[0] || "there";

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(160deg, #070b14 0%, #0d1424 50%, #0a0f1e 100%)" }}>
      <Navbar mail={mail} name={user.name} photo={user.profile} />

      {/* Ambient glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/4 w-[800px] h-[400px] opacity-[0.06] rounded-full"
          style={{ background: "radial-gradient(ellipse, #3b82f6, transparent)" }} />
        <div className="absolute bottom-0 right-1/4 w-[600px] h-[400px] opacity-[0.05] rounded-full"
          style={{ background: "radial-gradient(ellipse, #7c3aed, transparent)" }} />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 md:px-6 pt-24 pb-20">

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }} className="text-center mb-16">

          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border mb-6
                          border-blue-500/25 bg-blue-500/8 text-blue-300 text-xs font-medium">
            <Zap className="w-3 h-3" />
            AI-powered financial intelligence for Indian markets
          </div>

          <h1 className="text-4xl md:text-6xl font-bold text-white mb-4 leading-tight tracking-tight">
            Hello, {firstName}
            <span className="inline-block ml-3">👋</span>
          </h1>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto leading-relaxed">
            Your complete AI finance platform — from stock analysis to mutual fund recommendations,
            all in one place.
          </p>
        </motion.div>

        {/* ── Feature cards ─────────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-14">
          {FEATURES.map((f) => (
            <motion.div key={f.path}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: f.delay, duration: 0.4 }}
              className={`group relative rounded-2xl border p-6 cursor-pointer transition-all duration-300 ${f.border} ${f.glow}`}
              style={{ background: "rgba(13,20,36,0.7)" }}
              onClick={() => navigate(f.path)}>

              {/* Top row */}
              <div className="flex items-start justify-between mb-4">
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.emoji_bg} flex items-center justify-center text-2xl border border-white/8`}>
                  {f.icon}
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${f.badge.color}`}>
                  {f.badge.label}
                </span>
              </div>

              <h2 className="text-white font-bold text-lg mb-2 leading-tight">{f.title}</h2>
              <p className="text-gray-500 text-sm leading-relaxed mb-5">{f.desc}</p>

              <button
                onClick={e => { e.stopPropagation(); navigate(f.path); }}
                className={`flex items-center gap-2 px-4 py-2 ${f.ctaStyle} text-white font-semibold rounded-xl
                            transition-all text-sm group-hover:gap-3`}>
                <f.icon_component className="w-4 h-4" />
                {f.cta}
                <ArrowRight className="w-3.5 h-3.5 opacity-0 -ml-1 group-hover:opacity-100 group-hover:ml-0 transition-all" />
              </button>
            </motion.div>
          ))}
        </div>

        {/* ── Quick analysis prompts ────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
          <div className="flex items-center gap-3 mb-4">
            <div className="h-px flex-1 bg-white/6" />
            <p className="text-gray-600 text-xs uppercase tracking-widest font-medium px-2">Quick stock analysis</p>
            <div className="h-px flex-1 bg-white/6" />
          </div>
          <div className="flex flex-wrap gap-2 justify-center">
            {QUICK.map((q, i) => (
              <button key={i} onClick={() => goAnalyst(q)}
                className="text-sm px-4 py-2 rounded-xl border transition-all
                           text-gray-400 bg-white/4 border-white/8
                           hover:text-white hover:bg-blue-500/15 hover:border-blue-500/35
                           hover:shadow-[0_0_16px_rgba(59,130,246,0.1)]">
                {q}
              </button>
            ))}
          </div>
        </motion.div>

      </div>
    </div>
  );
};

export default HomePage;
