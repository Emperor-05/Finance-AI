import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Home, TrendingUp, LogOut, ChevronDown, BarChart2,
  Wallet, PiggyBank, LineChart, Zap,
} from "lucide-react";
import Cookies from "js-cookie";
import { toast } from "react-toastify";

const NAV = [
  { path: "/home",     label: "Home",          icon: Home },
  { path: "/stocks",   label: "AI Analyst",    icon: TrendingUp },
  { path: "/trading",  label: "Trading",       icon: BarChart2 },
  { path: "/expenses", label: "Expenses",      icon: Wallet },
  { path: "/fd",       label: "FD Rates",      icon: PiggyBank },
  { path: "/mf",       label: "Mutual Funds",  icon: LineChart },
];

const Navbar = ({ mail, name, photo }) => {
  const navigate  = useNavigate();
  const location  = useLocation();
  const [open, setOpen]         = useState(false);
  const [mobileOpen, setMobile] = useState(false);

  const logout = () => {
    Cookies.remove("sessionToken");
    localStorage.removeItem("userEmail");
    toast.success("Logged out");
    navigate("/", { replace: true });
  };

  const isActive = (path) => location.pathname === path;

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-50 border-b"
        style={{
          background: "rgba(5,8,16,0.85)",
          borderColor: "rgba(255,255,255,0.07)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
        }}>
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-14 flex items-center justify-between gap-4">

          {/* Logo */}
          <button onClick={() => navigate("/home")}
            className="flex items-center gap-2 shrink-0 group">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, #1d4ed8, #7c3aed)" }}>
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="text-white font-bold text-base tracking-tight
                             bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
              FinanceAI
            </span>
          </button>

          {/* Desktop nav links */}
          <div className="hidden md:flex items-center gap-0.5 flex-1 justify-center">
            {NAV.map(({ path, label, icon: Icon }) => (
              <button key={path} onClick={() => navigate(path)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  isActive(path)
                    ? "bg-blue-500/15 text-blue-300 border border-blue-500/30"
                    : "text-gray-500 hover:text-gray-200 hover:bg-white/6"
                }`}>
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Right: Profile + mobile toggle */}
          <div className="flex items-center gap-2 shrink-0">

            {/* Mobile menu toggle */}
            <button onClick={() => setMobile(!mobileOpen)}
              className="md:hidden p-1.5 text-gray-500 hover:text-white hover:bg-white/8 rounded-lg transition-all">
              <div className="w-4 h-3 flex flex-col justify-between">
                <span className={`block h-0.5 bg-current transition-all ${mobileOpen ? "rotate-45 translate-y-1.5" : ""}`} />
                <span className={`block h-0.5 bg-current transition-all ${mobileOpen ? "opacity-0" : ""}`} />
                <span className={`block h-0.5 bg-current transition-all ${mobileOpen ? "-rotate-45 -translate-y-1.5" : ""}`} />
              </div>
            </button>

            {/* Profile dropdown */}
            <div className="relative">
              <button onClick={() => { setOpen(!open); setMobile(false); }}
                className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white/6 transition-all group">
                {photo
                  ? <img src={photo} alt="" className="w-7 h-7 rounded-full object-cover ring-2 ring-white/10" />
                  : <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                      style={{ background: "linear-gradient(135deg, #2563eb, #7c3aed)" }}>
                      {(name || mail || "U")[0].toUpperCase()}
                    </div>
                }
                <span className="hidden md:block text-xs text-gray-400 group-hover:text-gray-200 max-w-[100px] truncate transition-colors">
                  {name?.split(" ")[0] || mail?.split("@")[0]}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-gray-600 transition-transform ${open ? "rotate-180" : ""}`} />
              </button>

              {open && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border shadow-2xl overflow-hidden z-50"
                  style={{ background: "rgba(13,20,36,0.98)", borderColor: "rgba(255,255,255,0.1)" }}>
                  <div className="px-4 py-3 border-b" style={{ borderColor: "rgba(255,255,255,0.07)" }}>
                    <p className="text-sm font-semibold text-white truncate">{name || "User"}</p>
                    <p className="text-xs text-gray-500 truncate mt-0.5">{mail}</p>
                  </div>
                  <button onClick={logout}
                    className="w-full px-4 py-3 flex items-center gap-2.5 text-sm text-red-400
                               hover:bg-red-500/10 transition-colors">
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden border-t px-4 py-3 grid grid-cols-2 gap-1.5"
            style={{ borderColor: "rgba(255,255,255,0.07)", background: "rgba(5,8,16,0.98)" }}>
            {NAV.map(({ path, label, icon: Icon }) => (
              <button key={path} onClick={() => { navigate(path); setMobile(false); }}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive(path)
                    ? "bg-blue-500/15 text-blue-300 border border-blue-500/25"
                    : "text-gray-500 hover:text-white hover:bg-white/6"
                }`}>
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>
        )}
      </nav>

      {/* Click-away to close dropdowns */}
      {(open || mobileOpen) && (
        <div className="fixed inset-0 z-40" onClick={() => { setOpen(false); setMobile(false); }} />
      )}
    </>
  );
};

export default Navbar;
