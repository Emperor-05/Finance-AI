import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Send, RotateCcw, ChevronRight, TrendingUp } from "lucide-react";
import Cookies from "js-cookie";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000/api/";

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${Cookies.get("sessionToken")}`,
});

// ── Questionnaire steps ────────────────────────────────────────────────────────
const STEPS = [
  {
    key: "budget",
    question: "What's your monthly investment budget?",
    options: ["Under ₹5,000", "₹5,000 – ₹20,000", "₹20,000 – ₹50,000", "₹50,000+"],
  },
  {
    key: "expected_return",
    question: "What annual return are you hoping for?",
    options: ["10–15% (steady, index-like)", "15–25% (growth)", "25%+ (high risk, high reward)"],
  },
  {
    key: "risk",
    question: "How much risk can you handle?",
    options: [
      "Low — I hate seeing losses",
      "Medium — some ups and downs are fine",
      "High — I can wait years for big gains",
    ],
  },
];

// ── Stock recommendation card ─────────────────────────────────────────────────
const StockCard = ({ stock }) => {
  const navigate = useNavigate();
  const abbr = (stock.symbol || "").replace(".NS", "").replace(".BO", "").slice(0, 4);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-3 bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5
                 hover:border-blue-500/50 cursor-pointer transition-all group"
      onClick={() => navigate(`/trading/stock/${stock.symbol}`)}
    >
      <div className="w-9 h-9 bg-blue-600/20 rounded-lg flex items-center justify-center
                      text-xs font-bold text-blue-400 shrink-0">
        {abbr}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-white text-sm font-semibold truncate">{stock.name}</p>
        <p className="text-gray-500 text-xs">{stock.symbol}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={e => { e.stopPropagation(); navigate(`/trading/stock/${stock.symbol}`); }}
          className="flex items-center gap-1 px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/40
                     text-blue-400 rounded-lg text-xs font-semibold transition-colors"
        >
          View Details <ChevronRight size={12} />
        </button>
      </div>
    </motion.div>
  );
};

// ── Chat bubbles ───────────────────────────────────────────────────────────────
const AIBubble = ({ text, stocks, isNew }) => (
  <motion.div
    initial={isNew ? { opacity: 0, y: 6 } : false}
    animate={{ opacity: 1, y: 0 }}
    className="flex items-start gap-2"
  >
    <div className="w-7 h-7 rounded-full bg-purple-600/30 flex items-center justify-center shrink-0 mt-0.5">
      <Sparkles size={13} className="text-purple-400" />
    </div>
    <div className="flex-1 min-w-0 space-y-2">
      {/* Text bubble */}
      <div className="bg-gray-800 border border-gray-700 rounded-2xl rounded-tl-sm px-4 py-3
                      text-sm text-gray-200 leading-relaxed whitespace-pre-wrap">
        {text}
      </div>

      {/* Stock cards */}
      {stocks && stocks.length > 0 && (
        <div className="space-y-2 pl-1">
          {stocks.map(s => <StockCard key={s.symbol} stock={s} />)}
        </div>
      )}
    </div>
  </motion.div>
);

const UserBubble = ({ text }) => (
  <motion.div
    initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
    className="flex justify-end"
  >
    <div className="bg-blue-600 rounded-2xl rounded-tr-sm px-4 py-3 text-sm text-white max-w-[80%]">
      {text}
    </div>
  </motion.div>
);

// ── Main component ─────────────────────────────────────────────────────────────
const AIAdvisorChat = () => {
  const [phase,    setPhase]    = useState("questions");
  const [step,     setStep]     = useState(0);
  const [profile,  setProfile]  = useState({});
  const [messages, setMessages] = useState([
    {
      role: "ai",
      text: "Hi! I'm your AI stock advisor 👋\nI'll help you find the right NSE stocks for you. Just answer 3 quick questions and I'll give you a personalised recommendation.",
      stocks: [],
      isNew: false,
    },
  ]);
  const [input,   setInput]   = useState("");
  const [loading, setLoading] = useState(false);

  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // ── Questionnaire ─────────────────────────────────────────────────────────

  const handleOption = async (option) => {
    const key        = STEPS[step].key;
    const newProfile = { ...profile, [key]: option };
    setProfile(newProfile);

    setMessages(prev => [...prev, { role: "user", text: option }]);

    if (step < STEPS.length - 1) {
      const nextStep = step + 1;
      setStep(nextStep);
      setTimeout(() => {
        setMessages(prev => [...prev, {
          role: "ai", text: STEPS[nextStep].question, stocks: [], isNew: true,
        }]);
      }, 350);
    } else {
      // All answered → get recommendation
      setPhase("chat");
      setLoading(true);
      setMessages(prev => [...prev, {
        role: "ai",
        text: "Got it! Analysing the best stocks for your profile…",
        stocks: [],
        isNew: true,
      }]);
      await callAdvisor(newProfile, "");
    }
  };

  // ── API call ──────────────────────────────────────────────────────────────

  const callAdvisor = async (profileData, question) => {
    setLoading(true);
    try {
      const r = await fetch(`${API}trading/ai/advisor`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ ...profileData, question }),
      });
      const data = await r.json();

      // Remove the "Analysing…" placeholder if it was added
      setMessages(prev => {
        const filtered = prev.filter(m => m.text !== "Got it! Analysing the best stocks for your profile…");
        return [
          ...filtered,
          {
            role:   "ai",
            text:   data.text   || data.response || "Sorry, something went wrong.",
            stocks: data.stocks || [],
            isNew:  true,
          },
        ];
      });
    } catch (_) {
      setMessages(prev => [...prev, {
        role: "ai", text: "Something went wrong. Please try again.", stocks: [], isNew: true,
      }]);
    }
    setLoading(false);
    inputRef.current?.focus();
  };

  // ── Follow-up send ────────────────────────────────────────────────────────

  const handleSend = async () => {
    const q = input.trim();
    if (!q || loading) return;
    setInput("");
    setMessages(prev => [...prev, { role: "user", text: q }]);
    await callAdvisor(profile, q);
  };

  // ── Reset ─────────────────────────────────────────────────────────────────

  const handleReset = () => {
    setPhase("questions");
    setStep(0);
    setProfile({});
    setMessages([{
      role: "ai",
      text: "Hi! I'm your AI stock advisor 👋\nI'll help you find the right NSE stocks for you. Just answer 3 quick questions and I'll give you a personalised recommendation.",
      stocks: [],
      isNew: false,
    }]);
    setInput("");
    setLoading(false);
  };

  return (
    <div className="bg-gradient-to-br from-purple-600/10 to-blue-600/10 border border-purple-500/20 rounded-2xl overflow-hidden">

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-purple-500/15">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-purple-400" />
          <span className="text-white font-semibold text-sm">AI Stock Advisor</span>
          {phase === "questions" && (
            <span className="text-xs text-gray-500">Step {step + 1} of {STEPS.length}</span>
          )}
        </div>
        <button onClick={handleReset} title="Start over"
          className="p-1.5 text-gray-500 hover:text-white transition-colors">
          <RotateCcw size={14} />
        </button>
      </div>

      {/* Messages */}
      <div className="flex flex-col gap-3 p-4 h-80 overflow-y-auto">
        {messages.map((msg, i) =>
          msg.role === "ai"
            ? <AIBubble key={i} text={msg.text} stocks={msg.stocks} isNew={msg.isNew} />
            : <UserBubble key={i} text={msg.text} />
        )}

        {/* Typing indicator */}
        {loading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-purple-600/30 flex items-center justify-center shrink-0">
              <Sparkles size={13} className="text-purple-400" />
            </div>
            <div className="bg-gray-800 border border-gray-700 rounded-2xl rounded-tl-sm px-4 py-3 flex gap-1">
              {[0, 1, 2].map(i => (
                <div key={i} className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                  style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </div>
          </motion.div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Questionnaire options */}
      <AnimatePresence>
        {phase === "questions" && !loading && (
          <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
            className="px-4 pb-4 flex flex-col gap-2 border-t border-purple-500/10 pt-3">
            {STEPS[step].options.map(opt => (
              <button key={opt} onClick={() => handleOption(opt)}
                className="w-full flex items-center justify-between px-4 py-2.5
                           bg-gray-800 hover:bg-gray-700 border border-gray-700 hover:border-purple-500/50
                           text-gray-200 text-sm rounded-xl transition-all text-left group">
                <span>{opt}</span>
                <ChevronRight size={14} className="text-gray-500 group-hover:text-purple-400 transition-colors shrink-0" />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Free-text input (chat phase) */}
      <AnimatePresence>
        {phase === "chat" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="px-3 pb-3 pt-1 border-t border-purple-500/10">
            <div className="flex items-center gap-2 bg-gray-800 border border-gray-700 rounded-xl
                            px-3 py-2 focus-within:border-purple-500 transition-colors mt-2">
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && !e.shiftKey && handleSend()}
                placeholder="Ask anything — sectors, what is P/E, should I buy now?…"
                className="flex-1 bg-transparent text-white text-sm placeholder-gray-500 focus:outline-none"
                disabled={loading}
              />
              <button onClick={handleSend} disabled={!input.trim() || loading}
                className="p-1.5 bg-purple-600 hover:bg-purple-500 disabled:bg-gray-700
                           disabled:text-gray-500 text-white rounded-lg transition-colors shrink-0">
                <Send size={13} />
              </button>
            </div>
            <p className="text-gray-600 text-xs mt-1.5 px-1">
              Ask about any stock, sector, or investing concept
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AIAdvisorChat;
