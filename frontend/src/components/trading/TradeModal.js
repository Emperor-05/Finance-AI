import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, TrendingUp, TrendingDown, AlertCircle, CheckCircle } from "lucide-react";

const fmt = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

const TradeModal = ({ stock, action: defaultAction, cash, onClose, onTrade }) => {
  const [action,  setAction]  = useState(defaultAction || "buy");
  const [qty,     setQty]     = useState(1);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");
  const [success, setSuccess] = useState(null);

  // Reset qty when stock changes
  useEffect(() => { setQty(1); setError(""); setSuccess(null); }, [stock]);

  if (!stock) return null;

  const price    = stock.current_price ?? stock.price ?? 0;
  const total    = price * qty;
  const maxBuy   = Math.floor(cash / price);
  const maxSell  = stock.qty ?? 0;
  const maxQty   = action === "buy" ? maxBuy : maxSell;
  const canTrade = qty > 0 && qty <= maxQty && !loading;

  const handleSubmit = async () => {
    setError("");
    setLoading(true);
    try {
      await onTrade(stock.symbol, action, qty);
      setSuccess({ action, qty, price, total });
    } catch (e) {
      setError(e.message || "Trade failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          className="bg-gray-900 border border-gray-700 rounded-2xl p-8 max-w-sm w-full text-center">
          <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-400" />
          </div>
          <h3 className="text-white font-bold text-xl mb-2">
            {success.action === "buy" ? "Order Placed!" : "Sold!"}
          </h3>
          <p className="text-gray-400 text-sm mb-1">
            {success.action === "buy" ? "Bought" : "Sold"} <span className="text-white font-semibold">{success.qty} share{success.qty > 1 ? "s" : ""}</span>
          </p>
          <p className="text-gray-400 text-sm mb-1">
            of <span className="text-white font-semibold">{stock.name || stock.symbol}</span>
          </p>
          <p className="text-gray-400 text-sm mb-6">
            at <span className="text-green-400 font-semibold">{fmt(success.price)}</span> each
            &nbsp;·&nbsp; Total <span className="text-white font-bold">{fmt(success.total)}</span>
          </p>
          <button onClick={onClose}
            className="w-full bg-green-600 hover:bg-green-500 text-white font-semibold py-3 rounded-xl transition-colors">
            Done
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <motion.div
        initial={{ scale: 0.92, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.92, opacity: 0 }}
        className="bg-gray-900 border border-gray-700 rounded-2xl p-6 max-w-md w-full">

        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="text-white font-bold text-lg leading-tight">{stock.name || stock.symbol}</h2>
            <p className="text-gray-400 text-xs mt-0.5">{stock.symbol}</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors p-1">
            <X size={20} />
          </button>
        </div>

        {/* Live price */}
        <div className="bg-gray-800 rounded-xl p-4 mb-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-xs mb-1">Current Price</p>
              <p className="text-white font-bold text-2xl">{fmt(price)}</p>
            </div>
            <div className={`flex items-center gap-1 text-sm font-medium ${stock.change_pct >= 0 ? "text-green-400" : "text-red-400"}`}>
              {stock.change_pct >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
              {stock.change_pct >= 0 ? "+" : ""}{(stock.change_pct ?? 0).toFixed(2)}%
            </div>
          </div>
          {action === "sell" && stock.gain !== undefined && (
            <div className={`mt-2 pt-2 border-t border-gray-700 text-xs ${stock.gain >= 0 ? "text-green-400" : "text-red-400"}`}>
              Your position: avg {fmt(stock.avg_cost)} · {stock.gain >= 0 ? "Gain" : "Loss"} {fmt(Math.abs(stock.gain))} ({stock.gain_pct >= 0 ? "+" : ""}{(stock.gain_pct ?? 0).toFixed(2)}%)
            </div>
          )}
        </div>

        {/* Buy / Sell toggle */}
        <div className="flex bg-gray-800 rounded-xl p-1 mb-5">
          {["buy", "sell"].map(a => (
            <button key={a} onClick={() => { setAction(a); setQty(1); setError(""); }}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all capitalize ${
                action === a
                  ? a === "buy"
                    ? "bg-green-600 text-white shadow"
                    : "bg-red-600 text-white shadow"
                  : "text-gray-400 hover:text-white"
              }`}>
              {a}
            </button>
          ))}
        </div>

        {/* Quantity input */}
        <div className="mb-4">
          <label className="text-gray-400 text-xs mb-2 block">
            Quantity &nbsp;
            <span className="text-gray-500">
              ({action === "buy" ? `max ${maxBuy} with your cash` : `max ${maxSell} shares owned`})
            </span>
          </label>
          <div className="flex items-center gap-3">
            <button onClick={() => setQty(q => Math.max(1, q - 1))}
              className="w-10 h-10 bg-gray-800 border border-gray-700 rounded-lg text-white font-bold text-lg hover:bg-gray-700 transition-colors">
              −
            </button>
            <input
              type="number" min="1" max={maxQty} value={qty}
              onChange={e => setQty(Math.max(1, Math.min(maxQty, parseInt(e.target.value) || 1)))}
              className="flex-1 text-center bg-gray-800 border border-gray-700 rounded-lg py-2.5 text-white font-bold text-lg focus:outline-none focus:border-blue-500"
            />
            <button onClick={() => setQty(q => Math.min(maxQty, q + 1))}
              className="w-10 h-10 bg-gray-800 border border-gray-700 rounded-lg text-white font-bold text-lg hover:bg-gray-700 transition-colors">
              +
            </button>
          </div>
          {maxQty > 0 && (
            <button onClick={() => setQty(maxQty)}
              className="mt-2 text-xs text-blue-400 hover:text-blue-300 transition-colors">
              Use max ({maxQty})
            </button>
          )}
        </div>

        {/* Order summary */}
        <div className="bg-gray-800/60 border border-gray-700 rounded-xl p-4 mb-5 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Price per share</span>
            <span className="text-white">{fmt(price)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Quantity</span>
            <span className="text-white">{qty}</span>
          </div>
          <div className="border-t border-gray-700 pt-2 flex justify-between font-bold">
            <span className="text-gray-300">Total {action === "buy" ? "Cost" : "Proceeds"}</span>
            <span className="text-white text-lg">{fmt(total)}</span>
          </div>
          {action === "buy" && (
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Remaining cash after</span>
              <span className={cash - total < 0 ? "text-red-400" : "text-gray-400"}>
                {fmt(Math.max(0, cash - total))}
              </span>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-xl p-3 mb-4">
            <AlertCircle size={16} className="text-red-400 mt-0.5 shrink-0" />
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        )}

        {/* Action button */}
        <button
          onClick={handleSubmit}
          disabled={!canTrade || qty > maxQty}
          className={`w-full py-3.5 rounded-xl font-bold text-white transition-all text-sm ${
            action === "buy"
              ? "bg-green-600 hover:bg-green-500 disabled:bg-green-900/50"
              : "bg-red-600 hover:bg-red-500 disabled:bg-red-900/50"
          } disabled:cursor-not-allowed disabled:opacity-50`}>
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Processing…
            </span>
          ) : (
            `${action === "buy" ? "Buy" : "Sell"} ${qty} Share${qty > 1 ? "s" : ""} · ${fmt(total)}`
          )}
        </button>

        <p className="text-center text-gray-600 text-xs mt-3">
          Paper trading — no real money involved
        </p>
      </motion.div>
    </div>
  );
};

export default TradeModal;
