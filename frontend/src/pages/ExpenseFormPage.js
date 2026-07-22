import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, ChevronLeft, CheckCircle, IndianRupee } from "lucide-react";
import Cookies from "js-cookie";
import Navbar from "../components/Navbar";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000/api/";

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${Cookies.get("sessionToken")}`,
});

const CITY_OPTIONS = [
  { value: "metro", label: "Metro City", sub: "Mumbai, Delhi, Bangalore, Chennai, Hyderabad, Kolkata" },
  { value: "tier1", label: "Tier 1 City", sub: "Pune, Ahmedabad, Jaipur, Lucknow, Surat, Chandigarh" },
  { value: "tier2", label: "Tier 2 City", sub: "Nagpur, Indore, Coimbatore, Visakhapatnam, Vadodara" },
  { value: "rural", label: "Tier 3 / Rural", sub: "Smaller towns, villages, semi-urban areas" },
];

const EXPENSE_FIELDS = [
  { key: "housing",        label: "Rent / Housing",        icon: "🏠", hint: "Monthly rent or home loan EMI" },
  { key: "groceries",      label: "Groceries",             icon: "🛒", hint: "Monthly grocery and kirana spend" },
  { key: "eating_out",     label: "Eating Out",            icon: "🍽️", hint: "Restaurants, Zomato, Swiggy, chai" },
  { key: "transportation", label: "Transportation",         icon: "🚌", hint: "Petrol, metro, auto, cab, bus pass" },
  { key: "emi_loans",      label: "EMI / Loans",           icon: "💳", hint: "Personal loan, credit card, vehicle EMI" },
  { key: "healthcare",     label: "Healthcare",            icon: "🏥", hint: "Medicines, doctor visits, insurance premium" },
  { key: "education",      label: "Education",             icon: "📚", hint: "School/college fees, courses, tuitions" },
  { key: "entertainment",  label: "Entertainment",         icon: "🎬", hint: "OTT, movies, outings, events" },
  { key: "personal_care",  label: "Personal Care",         icon: "💆", hint: "Salon, grooming, cosmetics" },
  { key: "clothing",       label: "Clothing & Shopping",   icon: "👗", hint: "Clothes, footwear, online shopping" },
  { key: "others",         label: "Other Expenses",        icon: "📦", hint: "Utilities, gifts, miscellaneous" },
];

const fmtINR = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n || 0);

const STEPS = ["About You", "Monthly Spending", "Savings & Review"];

// ── Input field ────────────────────────────────────────────────────────────────
const RupeeInput = ({ label, icon, hint, value, onChange }) => (
  <div className="space-y-1">
    <label className="text-gray-300 text-sm font-medium flex items-center gap-1.5">
      <span>{icon}</span> {label}
    </label>
    <div className="flex items-center bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5
                    focus-within:border-blue-500 transition-colors">
      <span className="text-gray-500 text-sm mr-1">₹</span>
      <input
        type="number" min="0" value={value || ""}
        onChange={e => onChange(parseFloat(e.target.value) || 0)}
        placeholder="0"
        className="flex-1 bg-transparent text-white text-sm focus:outline-none"
      />
    </div>
    {hint && <p className="text-gray-600 text-xs">{hint}</p>}
  </div>
);

// ── Main component ─────────────────────────────────────────────────────────────
const ExpenseFormPage = ({ mail }) => {
  const navigate = useNavigate();

  const [step,    setStep]    = useState(0);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  const [form, setForm] = useState({
    income: "", age: "", city_type: "",
    housing: 0, groceries: 0, eating_out: 0, transportation: 0,
    emi_loans: 0, healthcare: 0, education: 0, entertainment: 0,
    personal_care: 0, clothing: 0, others: 0, savings: 0,
  });

  const set = (key, val) => setForm(prev => ({ ...prev, [key]: val }));

  const totalSpent  = EXPENSE_FIELDS.reduce((s, f) => s + (parseFloat(form[f.key]) || 0), 0);
  const totalOut    = totalSpent + (parseFloat(form.savings) || 0);
  const leftover    = (parseFloat(form.income) || 0) - totalOut;

  const canNext = () => {
    if (step === 0) return form.income > 0 && form.age > 0 && form.city_type;
    if (step === 1) return totalSpent > 0;
    return true;
  };

  const handleSubmit = async () => {
    setLoading(true); setError("");
    try {
      const r = await fetch(`${API}expense/submit`, {
        method: "POST", headers: authHeaders(),
        body: JSON.stringify({ ...form, income: parseFloat(form.income), age: parseInt(form.age) }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail || "Failed to save");
      navigate(`/expenses/report/${data.id}`);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-950 pb-16">
      <Navbar mail={mail} />

      <div className="max-w-2xl mx-auto px-4 pt-24">

        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white">Log Monthly Expenses</h1>
          <p className="text-gray-400 text-sm mt-1">
            {new Date().toLocaleString("en-IN", { month: "long", year: "numeric" })} — Indian spending benchmarks
          </p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-8">
          {STEPS.map((s, i) => (
            <div key={i} className="flex items-center gap-2 flex-1">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-all ${
                i < step ? "bg-green-600 text-white" :
                i === step ? "bg-blue-600 text-white" :
                "bg-gray-800 text-gray-500"
              }`}>
                {i < step ? <CheckCircle size={14} /> : i + 1}
              </div>
              <span className={`text-xs font-medium hidden sm:block ${i === step ? "text-white" : "text-gray-500"}`}>
                {s}
              </span>
              {i < STEPS.length - 1 && <div className={`flex-1 h-px ${i < step ? "bg-green-600" : "bg-gray-800"}`} />}
            </div>
          ))}
        </div>

        {/* Step content */}
        <AnimatePresence mode="wait">
          <motion.div key={step}
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="bg-gray-900 border border-gray-800 rounded-2xl p-6">

            {/* ── Step 0: About You ── */}
            {step === 0 && (
              <div className="space-y-5">
                <h2 className="text-white font-bold text-lg">Tell us about yourself</h2>

                <div>
                  <label className="text-gray-300 text-sm font-medium mb-2 block">Monthly Take-Home Income</label>
                  <div className="flex items-center bg-gray-800 border border-gray-700 rounded-xl px-3 py-3
                                  focus-within:border-blue-500 transition-colors">
                    <span className="text-gray-400 text-sm mr-2 font-medium">₹</span>
                    <input type="number" min="0" value={form.income}
                      onChange={e => set("income", e.target.value)}
                      placeholder="e.g. 50000"
                      className="flex-1 bg-transparent text-white text-base focus:outline-none font-semibold"
                    />
                  </div>
                  <p className="text-gray-600 text-xs mt-1">After tax, in-hand salary or monthly earnings</p>
                </div>

                <div>
                  <label className="text-gray-300 text-sm font-medium mb-2 block">Your Age</label>
                  <input type="number" min="18" max="80" value={form.age}
                    onChange={e => set("age", e.target.value)}
                    placeholder="e.g. 27"
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white
                               focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="text-gray-300 text-sm font-medium mb-3 block">Where do you live?</label>
                  <div className="space-y-2">
                    {CITY_OPTIONS.map(c => (
                      <button key={c.value} onClick={() => set("city_type", c.value)}
                        className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
                          form.city_type === c.value
                            ? "bg-blue-600/20 border-blue-500 text-white"
                            : "bg-gray-800/50 border-gray-700 text-gray-300 hover:border-gray-600"
                        }`}>
                        <div className={`w-4 h-4 rounded-full border-2 shrink-0 ${
                          form.city_type === c.value ? "bg-blue-500 border-blue-500" : "border-gray-500"
                        }`} />
                        <div>
                          <p className="font-semibold text-sm">{c.label}</p>
                          <p className="text-gray-500 text-xs">{c.sub}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── Step 1: Expenses ── */}
            {step === 1 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-white font-bold text-lg">Monthly Spending</h2>
                  <div className="text-right">
                    <p className="text-gray-400 text-xs">Total entered</p>
                    <p className="text-white font-bold">{fmtINR(totalSpent)}</p>
                  </div>
                </div>
                <p className="text-gray-500 text-xs -mt-2">Enter ₹0 if a category doesn't apply to you</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {EXPENSE_FIELDS.map(f => (
                    <RupeeInput key={f.key} label={f.label} icon={f.icon} hint={f.hint}
                      value={form[f.key]} onChange={v => set(f.key, v)} />
                  ))}
                </div>
              </div>
            )}

            {/* ── Step 2: Savings & Review ── */}
            {step === 2 && (
              <div className="space-y-5">
                <h2 className="text-white font-bold text-lg">Savings & Review</h2>

                <RupeeInput label="Savings & Investments" icon="💰"
                  hint="SIP, FD, PPF, NPS, savings account — whatever you set aside this month"
                  value={form.savings} onChange={v => set("savings", v)} />

                {/* Summary */}
                <div className="bg-gray-800/60 border border-gray-700 rounded-xl p-4 space-y-2">
                  <h3 className="text-gray-300 font-semibold text-sm mb-3">Monthly Summary</h3>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Income</span>
                    <span className="text-white font-semibold">{fmtINR(form.income)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Total Spending</span>
                    <span className="text-white">{fmtINR(totalSpent)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Savings</span>
                    <span className="text-green-400">{fmtINR(form.savings)}</span>
                  </div>
                  <div className={`flex justify-between text-sm font-bold pt-2 border-t border-gray-700 ${
                    leftover >= 0 ? "text-green-400" : "text-red-400"
                  }`}>
                    <span>{leftover >= 0 ? "Unaccounted" : "Over budget!"}</span>
                    <span>{fmtINR(Math.abs(leftover))}</span>
                  </div>
                </div>

                {leftover < 0 && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                    <p className="text-red-400 text-sm">
                      Your total spending + savings exceeds your income by {fmtINR(Math.abs(leftover))}.
                      Please review your numbers.
                    </p>
                  </div>
                )}

                {error && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                    <p className="text-red-400 text-sm">{error}</p>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Navigation buttons */}
        <div className="flex gap-3 mt-5">
          {step > 0 && (
            <button onClick={() => setStep(s => s - 1)}
              className="flex items-center gap-2 px-5 py-3 bg-gray-800 hover:bg-gray-700
                         text-gray-300 font-semibold rounded-xl transition-colors text-sm">
              <ChevronLeft size={16} /> Back
            </button>
          )}
          {step < STEPS.length - 1 ? (
            <button onClick={() => { if (canNext()) setStep(s => s + 1); }}
              disabled={!canNext()}
              className="flex-1 flex items-center justify-center gap-2 py-3 bg-blue-600
                         hover:bg-blue-500 disabled:bg-gray-800 disabled:text-gray-600
                         text-white font-semibold rounded-xl transition-colors text-sm">
              Continue <ChevronRight size={16} />
            </button>
          ) : (
            <button onClick={handleSubmit} disabled={loading || leftover < -100}
              className="flex-1 flex items-center justify-center gap-2 py-3 bg-green-600
                         hover:bg-green-500 disabled:bg-gray-800 disabled:text-gray-600
                         text-white font-semibold rounded-xl transition-colors text-sm">
              {loading ? (
                <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving…</>
              ) : (
                <><CheckCircle size={16} /> View My Analysis</>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExpenseFormPage;
