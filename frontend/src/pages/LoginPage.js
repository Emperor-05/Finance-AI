import { useState } from "react";
import { Mail, Eye, EyeOff, User, Lock, AlertCircle, Phone } from "lucide-react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Cookies from "js-cookie";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000/api/";

const VideoBackground = () => (
  <>
    <style>{`
      .vbg{position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:0;overflow:hidden}
      .vbg video{width:100%;height:100%;object-fit:cover;}
      .vbg::after{content:'';position:absolute;inset:0;background:rgba(7,11,20,0.72);}
      .vglow1{position:fixed;top:0;left:25%;width:700px;height:350px;border-radius:50%;background:radial-gradient(ellipse,#3b82f6,transparent);opacity:0.07;pointer-events:none;z-index:1;}
      .vglow2{position:fixed;bottom:0;right:25%;width:500px;height:350px;border-radius:50%;background:radial-gradient(ellipse,#7c3aed,transparent);opacity:0.05;pointer-events:none;z-index:1;}
    `}</style>
    <div className="vbg">
      <video autoPlay loop muted playsInline>
        <source src="/stockvideo.mp4" type="video/mp4" />
      </video>
    </div>
    <div className="vglow1" />
    <div className="vglow2" />
  </>
);

const FIELD_BASE = "w-full pl-10 pr-4 py-2.5 rounded-lg text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all";
const FIELD_STYLE = { background:"rgba(255,255,255,0.06)", border:"1px solid rgba(255,255,255,0.1)" };
const FIELD_ERR   = { background:"rgba(255,255,255,0.06)", border:"1px solid rgba(239,68,68,0.55)" };

const Field = ({ icon: Icon, error, ...props }) => (
  <div className="w-full">
    <div className="relative">
      <Icon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4 z-10" />
      <input
        {...props}
        className={FIELD_BASE}
        style={error ? FIELD_ERR : FIELD_STYLE}
      />
    </div>
    {error && (
      <p className="flex items-center gap-1 mt-1 text-red-400 text-xs">
        <AlertCircle className="w-3 h-3" />{error}
      </p>
    )}
  </div>
);

const LoginPage = ({ setMail }) => {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [showPw,  setShowPw]  = useState(false);
  const [name,    setName]    = useState("");
  const [email,   setEmail]   = useState("");
  const [phone,   setPhone]   = useState("");
  const [pw,      setPw]      = useState("");
  const [cpw,     setCpw]     = useState("");
  const [errors,  setErrors]  = useState({});

  const clear = () => { setName(""); setEmail(""); setPhone(""); setPw(""); setCpw(""); setErrors({}); };

  const saveSession = (token, mail) => {
    const exp = new Date(Date.now() + 8 * 3600 * 1000);
    Cookies.set("sessionToken", token, { expires: exp, secure: true, sameSite: "Strict" });
    localStorage.setItem("userEmail", mail);
    if (setMail) setMail(mail);
  };

  const handleLogin = async () => {
    const id = toast.loading("Signing in…", { position: "top-center" });
    try {
      const res = await axios.post(`${API}auth/signin`, { email, password: pw });
      saveSession(res.data.token, email);
      toast.update(id, { render: "Welcome back!", type: "success", isLoading: false, autoClose: 2000 });
      clear();
      navigate("/home", { replace: true });
    } catch (e) {
      const msg = e.response?.data?.detail || "Invalid email or password.";
      toast.update(id, { render: msg, type: "error", isLoading: false, autoClose: 3000 });
    }
  };

  const handleSignup = async () => {
    const id = toast.loading("Creating account…", { position: "top-center" });
    try {
      await axios.post(`${API}auth/signup`, { email, name, phone, password: pw });
      toast.update(id, { render: "Account created! Please sign in.", type: "success", isLoading: false, autoClose: 3000 });
      clear();
      setIsLogin(true);
    } catch (e) {
      const msg = e.response?.data?.detail || "Signup failed. Try again.";
      toast.update(id, { render: msg, type: "error", isLoading: false, autoClose: 3000 });
    }
  };

  const validate = () => {
    const e = {};
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "Valid email required";
    if (!pw) e.pw = "Password required";
    if (!isLogin) {
      if (!name) e.name = "Name required";
      if (!phone || !/^\d{10}$/.test(phone)) e.phone = "Valid 10-digit number required";
      if (pw.length < 8) e.pw = "Min 8 characters";
      if (pw !== cpw)    e.cpw = "Passwords don't match";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = () => { if (validate()) isLogin ? handleLogin() : handleSignup(); };

  const I  = "lp-input w-full pl-10 pr-4 py-3 rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none transition-all";
  const IS = { background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.1)" };
  const IE = { background:"rgba(255,255,255,0.05)", border:"1px solid rgba(239,68,68,0.55)" };

  return (
    <>
      <ToastContainer position="top-center" autoClose={2500} />
      <VideoBackground />
      <style>{`
        .lp-card-wrap { padding:1px; border-radius:20px;
          background: linear-gradient(135deg, rgba(99,102,241,0.5) 0%, rgba(59,130,246,0.3) 50%, rgba(124,58,237,0.4) 100%); }
        .lp-card { border-radius:19px; background: linear-gradient(160deg, rgba(10,8,28,0.92) 0%, rgba(14,10,36,0.90) 100%); backdrop-filter: blur(28px); }
        .lp-btn { background: linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#3b82f6 100%); background-size:200% 200%; transition: background-position 0.4s, transform 0.15s, box-shadow 0.2s; }
        .lp-btn:hover { background-position: right center; transform:translateY(-1px); box-shadow:0 8px 25px rgba(124,58,237,0.45); }
        .lp-input:focus { border-color:rgba(139,92,246,0.6) !important; box-shadow:0 0 0 3px rgba(139,92,246,0.15); }
        @keyframes type2 { from{width:0;border-color:#818cf8} to{width:100%;border-color:#818cf8} }
        @keyframes noblink2 { to{border-color:transparent} }
      `}</style>

      <div className="relative min-h-screen flex items-stretch" style={{ zIndex:2 }}>

        {/* LEFT: Project identity */}
        <div className="hidden xl:flex flex-col justify-center px-20 flex-1">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-8 w-fit"
            style={{ background:"rgba(99,102,241,0.12)", border:"1px solid rgba(99,102,241,0.3)" }}>
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
            <span className="text-indigo-300 text-xs font-semibold tracking-wide">Academic Project · AI & Finance</span>
          </div>
          <h1 className="text-5xl font-extrabold leading-tight mb-2" style={{
            background:"linear-gradient(135deg,#e0e7ff 0%,#c7d2fe 30%,#a5b4fc 60%,#818cf8 100%)",
            WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent"
          }}>
            Personal Finance &amp;<br />Portfolio Management
          </h1>
          <h2 className="text-2xl font-semibold mb-6" style={{
            background:"linear-gradient(135deg,#7c3aed,#3b82f6)",
            WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent"
          }}>
            System with Interactive Learning Module<br />Using AI Agents
          </h2>
          <div className="w-16 h-0.5 mb-6 rounded-full" style={{ background:"linear-gradient(90deg,#6366f1,#7c3aed)" }} />
          <p className="text-gray-400 text-sm leading-relaxed max-w-md mb-10">
            A full-stack intelligent platform combining real-time stock analysis, paper trading with virtual capital, AI-powered financial coaching, expense benchmarking, and FD/MF recommendation engines.
          </p>
          <div className="flex flex-wrap gap-2.5">
            {[
              { label:"LangGraph Multi-Agent", c:"rgba(99,102,241,0.15)", t:"#a5b4fc", b:"rgba(99,102,241,0.3)" },
              { label:"FinBERT Sentiment",     c:"rgba(59,130,246,0.15)", t:"#93c5fd", b:"rgba(59,130,246,0.3)" },
              { label:"Paper Trading",         c:"rgba(16,185,129,0.12)", t:"#6ee7b7", b:"rgba(16,185,129,0.25)" },
              { label:"AI Finance Coach",      c:"rgba(124,58,237,0.15)", t:"#c4b5fd", b:"rgba(124,58,237,0.3)" },
              { label:"Real-time NSE/BSE",     c:"rgba(245,158,11,0.12)", t:"#fcd34d", b:"rgba(245,158,11,0.25)" },
            ].map(({ label, c, t, b }) => (
              <span key={label} className="px-3 py-1 rounded-full text-xs font-medium"
                style={{ background:c, color:t, border:`1px solid ${b}` }}>
                {label}
              </span>
            ))}
          </div>
        </div>

        {/* RIGHT: Card */}
        <div className="flex items-center justify-center w-full xl:w-[500px] xl:shrink-0 p-5 xl:p-14">
          <div className="w-full max-w-md">
            <div className="lp-card-wrap">
              <div className="lp-card px-8 py-9">

                <div className="xl:hidden text-center mb-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] mb-1" style={{ color:"#a5b4fc" }}>
                    Personal Finance &amp; Portfolio Management System
                  </p>
                  <p className="text-gray-600 text-[11px]">with Interactive Learning Module Using AI Agents</p>
                </div>

                <div className="text-center mb-7">
                  <h2 className="text-3xl font-bold inline-block overflow-hidden whitespace-nowrap"
                    style={{
                      borderRight:"0.12em solid #818cf8",
                      animation:"type2 0.8s steps(20) 0.2s 1 normal both, noblink2 0s 1.2s forwards",
                      background:"linear-gradient(135deg,#e0e7ff,#a5b4fc,#818cf8)",
                      WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent"
                    }}>
                    {isLogin ? "FinanceAI" : "Create Account"}
                  </h2>
                  <p className="text-gray-500 text-sm mt-2">{isLogin ? "Sign in to your account" : "Join FinanceAI today"}</p>
                </div>

                <div className="space-y-3.5">
                  {!isLogin && (
                    <div>
                      <div className="relative">
                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color:"#6366f1" }} />
                        <input type="text" value={name} onChange={e => setName(e.target.value)}
                          placeholder="Full name" className={I} style={errors.name ? IE : IS} />
                      </div>
                      {errors.name && <p className="flex items-center gap-1 mt-1 text-red-400 text-xs"><AlertCircle className="w-3 h-3" />{errors.name}</p>}
                    </div>
                  )}
                  {!isLogin && (
                    <div>
                      <div className="relative">
                        <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color:"#6366f1" }} />
                        <input type="text" value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g,"").slice(0,10))}
                          placeholder="Mobile (10 digits)" className={I} style={errors.phone ? IE : IS} />
                      </div>
                      {errors.phone && <p className="flex items-center gap-1 mt-1 text-red-400 text-xs"><AlertCircle className="w-3 h-3" />{errors.phone}</p>}
                    </div>
                  )}
                  <div>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color:"#6366f1" }} />
                      <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                        placeholder="Email address" className={I} style={errors.email ? IE : IS} />
                    </div>
                    {errors.email && <p className="flex items-center gap-1 mt-1 text-red-400 text-xs"><AlertCircle className="w-3 h-3" />{errors.email}</p>}
                  </div>
                  <div>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color:"#6366f1" }} />
                      <input type={showPw ? "text" : "password"} value={pw} onChange={e => setPw(e.target.value)}
                        placeholder="Password" className={`${I} pr-11`} style={errors.pw ? IE : IS} />
                      <button type="button" onClick={() => setShowPw(!showPw)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-indigo-300 transition-colors">
                        {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.pw && <p className="flex items-center gap-1 mt-1 text-red-400 text-xs"><AlertCircle className="w-3 h-3" />{errors.pw}</p>}
                  </div>
                  {!isLogin && (
                    <div>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color:"#6366f1" }} />
                        <input type={showPw ? "text" : "password"} value={cpw} onChange={e => setCpw(e.target.value)}
                          placeholder="Confirm password" className={I} style={errors.cpw ? IE : IS} />
                      </div>
                      {errors.cpw && <p className="flex items-center gap-1 mt-1 text-red-400 text-xs"><AlertCircle className="w-3 h-3" />{errors.cpw}</p>}
                    </div>
                  )}
                  <button onClick={submit}
                    className="lp-btn w-full py-3 text-white font-bold rounded-xl text-sm mt-1 tracking-wide">
                    {isLogin ? "Sign In" : "Create Account"}
                  </button>
                </div>

                <p className="text-center text-sm text-gray-600 mt-6">
                  {isLogin ? "Don't have an account? " : "Already have an account? "}
                  <button onClick={() => { setIsLogin(!isLogin); clear(); }}
                    className="font-bold transition-colors hover:text-indigo-300"
                    style={{ color:"#818cf8" }}>
                    {isLogin ? "Sign up" : "Sign in"}
                  </button>
                </p>

              </div>
            </div>
          </div>
        </div>

      </div>
    </>
  );
};

export default LoginPage;
