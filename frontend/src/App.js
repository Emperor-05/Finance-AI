import { useState, useEffect } from "react";
import { Routes, Route, useNavigate, useLocation } from "react-router-dom";
import Cookies from "js-cookie";
import Loader from "./components/Loader";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import HomePage from "./pages/HomePage";
import StockAnalysisPage from "./pages/StockAnalysisPage";
import MeetingSetupPage from "./pages/MeetingSetupPage";
import MeetingLobbyPage from "./pages/MeetingLobbyPage";
import MeetingRoomPage from "./pages/MeetingRoomPage";
import TradingPage from "./pages/TradingPage";
import StockDetailPage from "./pages/StockDetailPage";
import ExpensePage from "./pages/ExpensePage";
import ExpenseFormPage from "./pages/ExpenseFormPage";
import ExpenseReportPage from "./pages/ExpenseReportPage";
import FDPage from "./pages/FDPage";
import MFPage from "./pages/MFPage";

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
};

const App = () => {
  const [mail,    setMail]    = useState(localStorage.getItem("userEmail") || "");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const token = Cookies.get("sessionToken");
    const saved = localStorage.getItem("userEmail");
    if (token && saved) {
      setMail(saved);
      if (window.location.pathname === "/") navigate("/home", { replace: true });
    } else {
      setMail("");
      localStorage.removeItem("userEmail");
    }
    setLoading(false);
  }, [navigate]);

  if (loading) return <Loader />;

  return (
    <>
    <ScrollToTop />
    <Routes>
      <Route path="/"               element={<LoginPage setMail={setMail} />} />
      <Route path="/home"           element={<ProtectedRoute mail={mail}><HomePage mail={mail} /></ProtectedRoute>} />
      <Route path="/stocks"         element={<ProtectedRoute mail={mail}><StockAnalysisPage mail={mail} /></ProtectedRoute>} />
      <Route path="/meeting-setup"  element={<ProtectedRoute mail={mail}><MeetingSetupPage mail={mail} /></ProtectedRoute>} />
      <Route path="/meeting-lobby"  element={<ProtectedRoute mail={mail}><MeetingLobbyPage mail={mail} /></ProtectedRoute>} />
      <Route path="/meeting-room"   element={<ProtectedRoute mail={mail}><MeetingRoomPage  mail={mail} /></ProtectedRoute>} />
      <Route path="/trading"                    element={<ProtectedRoute mail={mail}><TradingPage      mail={mail} /></ProtectedRoute>} />
      <Route path="/trading/stock/:symbol"      element={<ProtectedRoute mail={mail}><StockDetailPage  mail={mail} /></ProtectedRoute>} />
      <Route path="/expenses"                    element={<ProtectedRoute mail={mail}><ExpensePage       mail={mail} /></ProtectedRoute>} />
      <Route path="/expenses/new"                element={<ProtectedRoute mail={mail}><ExpenseFormPage   mail={mail} /></ProtectedRoute>} />
      <Route path="/expenses/report/:id"         element={<ProtectedRoute mail={mail}><ExpenseReportPage mail={mail} /></ProtectedRoute>} />
      <Route path="/fd"                           element={<ProtectedRoute mail={mail}><FDPage             mail={mail} /></ProtectedRoute>} />
      <Route path="/mf"                           element={<ProtectedRoute mail={mail}><MFPage             mail={mail} /></ProtectedRoute>} />
    </Routes>
    </>
  );
};

export default App;
