"""
trading_service.py — Paper Trading Business Logic
==================================================
Handles portfolio CRUD, order execution, live price fetching, watchlist,
market overview, stock details, and AI recommendation.
All prices in INR. Starting balance ₹10,00,000.
"""

import json
import re
import asyncio
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Optional
import yfinance as yf

from database import get_db
from config import GROQ_API_KEY, GROQ_MODEL_FAST

STARTING_BALANCE = 1_000_000.0   # ₹10,00,000 (10 lakhs)

# ── Curated Indian stock universe ─────────────────────────────────────────────
POPULAR_STOCKS = [
    ("RELIANCE.NS",   "Reliance Industries"),
    ("TCS.NS",        "Tata Consultancy Services"),
    ("HDFCBANK.NS",   "HDFC Bank"),
    ("BHARTIARTL.NS", "Bharti Airtel"),
    ("ICICIBANK.NS",  "ICICI Bank"),
    ("INFOSYS.NS",    "Infosys"),
    ("SBIN.NS",       "State Bank of India"),
    ("HINDUNILVR.NS", "Hindustan Unilever"),
    ("ITC.NS",        "ITC Limited"),
    ("KOTAKBANK.NS",  "Kotak Mahindra Bank"),
    ("LT.NS",         "Larsen & Toubro"),
    ("AXISBANK.NS",   "Axis Bank"),
    ("MARUTI.NS",     "Maruti Suzuki"),
    ("BAJFINANCE.NS", "Bajaj Finance"),
    ("TITAN.NS",      "Titan Company"),
    ("HCLTECH.NS",    "HCL Technologies"),
    ("WIPRO.NS",      "Wipro"),
    ("TATAMOTORS.NS", "Tata Motors"),
    ("TATASTEEL.NS",  "Tata Steel"),
    ("SUNPHARMA.NS",  "Sun Pharmaceutical"),
    ("NESTLEIND.NS",  "Nestlé India"),
    ("TECHM.NS",      "Tech Mahindra"),
    ("ADANIENT.NS",   "Adani Enterprises"),
    ("ADANIPORTS.NS", "Adani Ports"),
    ("BAJAJFINSV.NS", "Bajaj Finserv"),
    ("ULTRACEMCO.NS", "UltraTech Cement"),
    ("ASIANPAINT.NS", "Asian Paints"),
    ("NTPC.NS",       "NTPC"),
    ("POWERGRID.NS",  "Power Grid"),
    ("DIVISLAB.NS",   "Divi's Laboratories"),
]

_executor = ThreadPoolExecutor(max_workers=12)


# ── Price helpers ─────────────────────────────────────────────────────────────

def _fetch_price(symbol: str) -> dict:
    """Return {price, change, change_pct, currency} for a resolved symbol."""
    ticker     = yf.Ticker(symbol)
    fi         = ticker.fast_info
    price      = getattr(fi, "last_price",      None)
    prev_close = getattr(fi, "previous_close",  None)
    currency   = getattr(fi, "currency", "INR") or "INR"

    if not price or float(price) <= 0:
        raise ValueError(f"No live price available for {symbol}")

    price      = float(price)
    prev_close = float(prev_close) if prev_close else price
    change     = price - prev_close
    change_pct = (change / prev_close * 100) if prev_close else 0.0

    return {
        "price":      round(price,      2),
        "change":     round(change,     2),
        "change_pct": round(change_pct, 2),
        "currency":   currency,
    }


def _get_display_name(symbol: str, fallback: str = "") -> str:
    try:
        info = yf.Ticker(symbol).info
        return info.get("longName") or info.get("shortName") or fallback or symbol
    except Exception:
        return fallback or symbol


# ── Portfolio helpers ─────────────────────────────────────────────────────────

async def get_or_create_portfolio(email: str) -> dict:
    db  = get_db()
    doc = await db.portfolios.find_one({"email": email})
    if not doc:
        now = datetime.now(timezone.utc)
        doc = {
            "email":      email,
            "cash":       STARTING_BALANCE,
            "positions":  [],
            "created_at": now,
            "updated_at": now,
        }
        await db.portfolios.insert_one(doc)
    return doc


async def get_portfolio_with_live_prices(email: str) -> dict:
    portfolio = await get_or_create_portfolio(email)

    enriched      = []
    total_invested = 0.0
    total_value    = 0.0

    for pos in portfolio["positions"]:
        try:
            q              = _fetch_price(pos["symbol"])
            current_price  = q["price"]
            invested       = pos["qty"] * pos["avg_cost"]
            current_value  = pos["qty"] * current_price
            gain           = current_value - invested
            gain_pct       = (gain / invested * 100) if invested else 0.0
            enriched.append({
                **pos,
                "current_price": current_price,
                "change":        q["change"],
                "change_pct":    q["change_pct"],
                "invested":      round(invested,      2),
                "current_value": round(current_value, 2),
                "gain":          round(gain,           2),
                "gain_pct":      round(gain_pct,       2),
            })
            total_invested += invested
            total_value    += current_value
        except Exception:
            # Price unavailable → use avg_cost as placeholder
            invested = pos["qty"] * pos["avg_cost"]
            enriched.append({
                **pos,
                "current_price": pos["avg_cost"],
                "change":        0.0,
                "change_pct":    0.0,
                "invested":      round(invested, 2),
                "current_value": round(invested, 2),
                "gain":          0.0,
                "gain_pct":      0.0,
            })
            total_invested += invested
            total_value    += invested

    total_gain     = total_value - total_invested
    total_gain_pct = (total_gain / total_invested * 100) if total_invested else 0.0
    net_worth      = portfolio["cash"] + total_value

    return {
        "cash":           round(portfolio["cash"],    2),
        "net_worth":      round(net_worth,            2),
        "total_invested": round(total_invested,       2),
        "total_value":    round(total_value,          2),
        "total_gain":     round(total_gain,           2),
        "total_gain_pct": round(total_gain_pct,       2),
        "positions":      enriched,
        "created_at":     portfolio["created_at"],
    }


# ── Order execution ───────────────────────────────────────────────────────────

async def execute_buy(email: str, symbol: str, qty: int) -> dict:
    from agents.stock_agent import resolve_ticker

    resolved = resolve_ticker(symbol)
    if not resolved:
        raise ValueError(f"Could not find a stock matching '{symbol}'. Try a ticker like RELIANCE.NS")

    price_data = _fetch_price(resolved)
    price      = price_data["price"]
    name       = _get_display_name(resolved, symbol)
    total_cost = round(price * qty, 2)

    db        = get_db()
    portfolio = await get_or_create_portfolio(email)

    if portfolio["cash"] < total_cost:
        raise ValueError(
            f"Insufficient funds. You need ₹{total_cost:,.2f} but have ₹{portfolio['cash']:,.2f}"
        )

    positions = list(portfolio["positions"])
    existing  = next((p for p in positions if p["symbol"] == resolved), None)

    if existing:
        old_total         = existing["qty"] * existing["avg_cost"]
        existing["qty"]  += qty
        existing["avg_cost"] = (old_total + total_cost) / existing["qty"]
        existing["name"]  = name
    else:
        positions.append({
            "symbol":   resolved,
            "name":     name,
            "qty":      qty,
            "avg_cost": price,
        })

    new_cash = round(portfolio["cash"] - total_cost, 2)
    now      = datetime.now(timezone.utc)

    await db.portfolios.update_one(
        {"email": email},
        {"$set": {"cash": new_cash, "positions": positions, "updated_at": now}},
    )

    trade = {
        "email":     email,
        "symbol":    resolved,
        "name":      name,
        "action":    "buy",
        "qty":       qty,
        "price":     price,
        "total":     total_cost,
        "timestamp": now,
    }
    await db.trades.insert_one(trade)

    return {
        "symbol":         resolved,
        "name":           name,
        "action":         "buy",
        "qty":            qty,
        "price":          price,
        "total":          total_cost,
        "cash_remaining": new_cash,
    }


async def execute_sell(email: str, symbol: str, qty: int) -> dict:
    from agents.stock_agent import resolve_ticker

    # For sell, try direct symbol first (since user will pass exact ticker from UI)
    resolved = resolve_ticker(symbol) or symbol

    db        = get_db()
    portfolio = await get_or_create_portfolio(email)
    positions = list(portfolio["positions"])
    existing  = next((p for p in positions if p["symbol"] == resolved), None)

    if not existing:
        raise ValueError(f"You don't own any shares of {resolved}")

    if existing["qty"] < qty:
        raise ValueError(f"You only have {existing['qty']} share(s) of {resolved} — cannot sell {qty}")

    price_data    = _fetch_price(resolved)
    price         = price_data["price"]
    name          = existing.get("name", resolved)
    total_proceeds = round(price * qty, 2)

    existing["qty"] -= qty
    if existing["qty"] == 0:
        positions = [p for p in positions if p["symbol"] != resolved]

    new_cash = round(portfolio["cash"] + total_proceeds, 2)
    now      = datetime.now(timezone.utc)

    await db.portfolios.update_one(
        {"email": email},
        {"$set": {"cash": new_cash, "positions": positions, "updated_at": now}},
    )

    trade = {
        "email":     email,
        "symbol":    resolved,
        "name":      name,
        "action":    "sell",
        "qty":       qty,
        "price":     price,
        "total":     total_proceeds,
        "timestamp": now,
    }
    await db.trades.insert_one(trade)

    return {
        "symbol":         resolved,
        "name":           name,
        "action":         "sell",
        "qty":            qty,
        "price":          price,
        "total":          total_proceeds,
        "cash_remaining": new_cash,
    }


async def reset_portfolio(email: str) -> None:
    now = datetime.now(timezone.utc)
    db  = get_db()
    await db.portfolios.update_one(
        {"email": email},
        {"$set": {"cash": STARTING_BALANCE, "positions": [], "updated_at": now}},
        upsert=True,
    )
    # Delete trade history for this user too
    await db.trades.delete_many({"email": email})


# ── Trade history ─────────────────────────────────────────────────────────────

async def get_trade_history(email: str, limit: int = 50) -> list:
    db     = get_db()
    cursor = db.trades.find({"email": email}, {"_id": 0}).sort("timestamp", -1).limit(limit)
    return await cursor.to_list(length=limit)


# ── Live quote & search ───────────────────────────────────────────────────────

def get_live_quote(symbol: str) -> dict:
    from agents.stock_agent import resolve_ticker
    resolved = resolve_ticker(symbol) or symbol
    if not resolved:
        raise ValueError(f"Could not resolve '{symbol}'")

    q    = _fetch_price(resolved)
    name = _get_display_name(resolved)
    return {"symbol": resolved, "name": name, **q}


def search_stocks(query: str) -> list:
    """Search NSE/BSE stocks by name or ticker. Returns up to 8 results, Indian stocks first."""
    try:
        results = yf.Search(query, max_results=15).quotes
        indian, others = [], []
        for r in results:
            sym   = r.get("symbol", "")
            name  = r.get("longname") or r.get("shortname") or sym
            exch  = r.get("exchange", "")
            qtype = r.get("quoteType", "")
            if qtype != "EQUITY" or not sym:
                continue
            entry = {"symbol": sym, "name": name, "exchange": exch}
            if sym.endswith(".NS") or sym.endswith(".BO"):
                indian.append(entry)
            else:
                others.append(entry)
        return (indian + others)[:8]
    except Exception:
        return []


# ── Watchlist ─────────────────────────────────────────────────────────────────

async def get_watchlist_with_prices(email: str) -> list:
    db  = get_db()
    doc = await db.watchlists.find_one({"email": email})
    if not doc or not doc.get("symbols"):
        return []

    result = []
    for sym in doc["symbols"]:
        try:
            q    = _fetch_price(sym)
            name = _get_display_name(sym)
            result.append({"symbol": sym, "name": name, **q})
        except Exception:
            result.append({
                "symbol": sym, "name": sym,
                "price": 0, "change": 0, "change_pct": 0, "currency": "INR",
            })
    return result


async def add_to_watchlist(email: str, symbol: str) -> None:
    from agents.stock_agent import resolve_ticker
    resolved = resolve_ticker(symbol) or symbol
    if not resolved:
        raise ValueError(f"Could not resolve ticker for '{symbol}'")
    db = get_db()
    await db.watchlists.update_one(
        {"email": email},
        {"$addToSet": {"symbols": resolved}},
        upsert=True,
    )
    return resolved


async def remove_from_watchlist(email: str, symbol: str) -> None:
    db = get_db()
    await db.watchlists.update_one({"email": email}, {"$pull": {"symbols": symbol}})


# ── Market overview ───────────────────────────────────────────────────────────

def _fetch_one(symbol_name: tuple) -> dict | None:
    symbol, name = symbol_name
    try:
        fi         = yf.Ticker(symbol).fast_info
        price      = float(getattr(fi, "last_price",     0) or 0)
        prev_close = float(getattr(fi, "previous_close", 0) or 0)
        if price <= 0:
            return None
        change     = price - prev_close
        change_pct = (change / prev_close * 100) if prev_close else 0.0
        return {
            "symbol":     symbol,
            "name":       name,
            "price":      round(price,      2),
            "change":     round(change,     2),
            "change_pct": round(change_pct, 2),
        }
    except Exception:
        return None


async def get_market_overview() -> dict:
    """Parallel-fetch all popular stocks, return gainers + losers + all."""
    loop    = asyncio.get_event_loop()
    futures = [loop.run_in_executor(_executor, _fetch_one, item) for item in POPULAR_STOCKS]
    results = await asyncio.gather(*futures)
    stocks  = [r for r in results if r]
    stocks.sort(key=lambda x: x["change_pct"], reverse=True)
    return {
        "gainers": stocks[:5],
        "losers":  list(reversed(stocks[-5:])),
        "all":     stocks,
    }


# ── Stock detail (chart + metrics) ───────────────────────────────────────────

def get_stock_details(symbol: str, period: str = "3mo") -> dict:
    """Full stock details with OHLCV history for the frontend chart."""
    PERIOD_MAP = {
        "1W": ("7d",  "1h"),
        "1M": ("1mo", "1d"),
        "3M": ("3mo", "1d"),
        "6M": ("6mo", "1d"),
        "1Y": ("1y",  "1d"),
    }
    yf_period, interval = PERIOD_MAP.get(period, ("3mo", "1d"))

    ticker = yf.Ticker(symbol)
    info   = ticker.info or {}
    fi     = ticker.fast_info

    price      = float(getattr(fi, "last_price",     0) or info.get("currentPrice",  0) or 0)
    prev_close = float(getattr(fi, "previous_close", 0) or info.get("previousClose", 0) or 0)
    change     = price - prev_close
    change_pct = (change / prev_close * 100) if prev_close else 0.0

    hist = ticker.history(period=yf_period, interval=interval)
    history = []
    for ts, row in hist.iterrows():
        label = ts.strftime("%d %b") if interval == "1d" else ts.strftime("%d %b %H:%M")
        history.append({
            "date":   label,
            "close":  round(float(row["Close"]),  2),
            "open":   round(float(row["Open"]),   2),
            "high":   round(float(row["High"]),   2),
            "low":    round(float(row["Low"]),    2),
            "volume": int(row["Volume"]),
        })

    def _fmt_mc(v):
        if not v:
            return None
        if v >= 1e12:
            return f"₹{v/1e12:.2f}T"
        if v >= 1e9:
            return f"₹{v/1e9:.2f}B"
        if v >= 1e7:
            return f"₹{v/1e7:.2f}Cr"
        return f"₹{v:,.0f}"

    return {
        "symbol":       symbol,
        "name":         info.get("longName") or info.get("shortName") or symbol,
        "price":        round(price,      2),
        "change":       round(change,     2),
        "change_pct":   round(change_pct, 2),
        "prev_close":   round(prev_close, 2),
        "open":         info.get("open")         or info.get("regularMarketOpen"),
        "day_high":     info.get("dayHigh")      or info.get("regularMarketDayHigh"),
        "day_low":      info.get("dayLow")       or info.get("regularMarketDayLow"),
        "week_52_high": info.get("fiftyTwoWeekHigh"),
        "week_52_low":  info.get("fiftyTwoWeekLow"),
        "market_cap":   _fmt_mc(info.get("marketCap")),
        "pe_ratio":     round(info.get("trailingPE", 0) or 0, 2) or None,
        "eps":          info.get("trailingEps"),
        "beta":         round(info.get("beta", 0) or 0, 2) or None,
        "dividend_yield": round((info.get("dividendYield") or 0) * 100, 2) or None,
        "volume":       info.get("volume") or info.get("regularMarketVolume"),
        "avg_volume":   info.get("averageVolume"),
        "sector":       info.get("sector"),
        "industry":     info.get("industry"),
        "about":        (info.get("longBusinessSummary") or "")[:400],
        "history":      history,
        "currency":     "INR",
    }


# ── AI analysis for a single stock ───────────────────────────────────────────

def get_ai_stock_analysis(symbol: str, name: str, price: float,
                           change_pct: float, pe: float | None,
                           beta: float | None, sector: str | None) -> dict:
    """Stream-free Groq analysis: pros, cons, verdict for a stock."""
    from langchain_groq import ChatGroq
    from langchain_core.messages import HumanMessage, SystemMessage

    llm = ChatGroq(api_key=GROQ_API_KEY, model=GROQ_MODEL_FAST, temperature=0.4, max_tokens=500)

    prompt = f"""You are a friendly stock market teacher explaining to an Indian beginner whether to invest in a stock.

Stock: {name} ({symbol})
Current price: ₹{price:,.2f}
Today's change: {change_pct:+.2f}%
P/E ratio: {pe or 'N/A'}
Beta (volatility): {beta or 'N/A'}
Sector: {sector or 'N/A'}

Give a BEGINNER-FRIENDLY analysis in this EXACT JSON format (no extra text):
{{
  "summary": "1-sentence plain English what this company does",
  "pros": ["pro 1 (simple, 1 line)", "pro 2", "pro 3"],
  "cons": ["con 1 (simple, 1 line)", "con 2"],
  "verdict": "BUY / HOLD / WAIT",
  "verdict_reason": "1-2 sentences why, in plain English",
  "risk_level": "Low / Medium / High",
  "beginner_friendly": true or false
}}"""

    resp  = llm.invoke([SystemMessage("Respond ONLY with valid JSON."), HumanMessage(prompt)])
    text  = resp.content.strip()
    match = re.search(r"\{.*\}", text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group())
        except Exception:
            pass
    return {
        "summary": f"{name} is listed on NSE.",
        "pros": ["Real company with market history", "Liquid stock — easy to buy/sell"],
        "cons": ["Market conditions change", "No guaranteed returns"],
        "verdict": "HOLD",
        "verdict_reason": "Analysis unavailable right now. Use AI Stock Analyst for a deeper look.",
        "risk_level": "Medium",
        "beginner_friendly": True,
    }


# ── AI advisor chatbot ───────────────────────────────────────────────────────

async def get_ai_advisor_response(
    email: str,
    budget: str,
    expected_return: str,
    risk: str,
    question: str,
) -> dict:
    """Returns {"text": str, "stocks": [{"symbol": "X.NS", "name": "Y"}, ...]}"""
    from langchain_groq import ChatGroq
    from langchain_core.messages import HumanMessage, SystemMessage

    portfolio   = await get_or_create_portfolio(email)
    owned_names = [p.get("name", p["symbol"]) for p in portfolio["positions"]]
    cash        = portfolio["cash"]

    # Build a lookup: name → symbol from our curated list
    stock_lookup = {name.lower(): sym for sym, name in POPULAR_STOCKS}

    system = """You are a friendly, plain-English stock market teacher helping an Indian beginner
learn investing through paper trading (virtual money, zero real risk).

ALWAYS respond in this exact JSON format — no markdown, no extra text:
{
  "text": "your plain-English response here",
  "stocks": [
    {"symbol": "HDFCBANK.NS", "name": "HDFC Bank"},
    {"symbol": "ITC.NS", "name": "ITC Limited"}
  ]
}

Rules for "text":
- 3-5 sentences max for general questions, 1-2 sentences intro + stock list for recommendations
- Simple everyday language, no jargon without a quick explanation
- Encouraging, beginner-friendly tone

Rules for "stocks":
- Only include stocks you explicitly recommend in "text"
- Use exact NSE symbols (ending in .NS) from this list: """ + ", ".join(f"{s} ({n})" for s, n in POPULAR_STOCKS) + """
- Empty array [] if no specific stocks are recommended (e.g. answering a general question)"""

    profile_context = f"""User's investment profile:
- Monthly budget: {budget or 'not specified'}
- Expected annual return: {expected_return or 'not specified'}
- Risk tolerance: {risk or 'not specified'}
- Virtual cash available: ₹{cash:,.0f}
- Stocks currently holding: {', '.join(owned_names) if owned_names else 'None yet — just starting out'}"""

    if not question:
        user_msg = f"""{profile_context}

Recommend 2-3 specific NSE stocks for this profile. In "text":
1. One sentence on what TYPE of stocks suit them (large-cap vs small-cap, sector, growth vs dividend)
2. Then list the stocks with a one-line reason each."""
    else:
        user_msg = f"""{profile_context}

User's question: {question}

Answer clearly. If recommending specific stocks include them in "stocks", otherwise leave it empty."""

    llm  = ChatGroq(api_key=GROQ_API_KEY, model=GROQ_MODEL_FAST, temperature=0.4, max_tokens=400)
    resp = llm.invoke([SystemMessage(system), HumanMessage(user_msg)])
    raw  = resp.content.strip()

    # Parse JSON — fallback gracefully if LLM doesn't follow format
    match = re.search(r"\{.*\}", raw, re.DOTALL)
    if match:
        try:
            parsed = json.loads(match.group())
            return {
                "text":   parsed.get("text", raw),
                "stocks": parsed.get("stocks", []),
            }
        except Exception:
            pass

    return {"text": raw, "stocks": []}


# ── AI portfolio recommendation ───────────────────────────────────────────────

async def get_ai_recommendation(email: str) -> dict:
    """AI picks the best stock for this user from popular stocks + their watchlist."""
    from langchain_groq import ChatGroq
    from langchain_core.messages import HumanMessage, SystemMessage

    portfolio = await get_or_create_portfolio(email)
    owned     = [p["symbol"] for p in portfolio["positions"]]
    cash      = portfolio["cash"]

    # Pick 8 candidate stocks (not already owned)
    candidates = [(s, n) for s, n in POPULAR_STOCKS if s not in owned][:8]
    if not candidates:
        candidates = POPULAR_STOCKS[:8]

    # Fetch basic data in parallel
    loop    = asyncio.get_event_loop()
    futures = [loop.run_in_executor(_executor, _fetch_one, item) for item in candidates]
    results = await asyncio.gather(*futures)
    stocks  = [r for r in results if r]

    if not stocks:
        return {"error": "Could not fetch market data right now."}

    llm = ChatGroq(api_key=GROQ_API_KEY, model=GROQ_MODEL_FAST, temperature=0.3, max_tokens=400)

    prompt = f"""You are helping an Indian beginner choose their next stock to buy using paper (virtual) money.

User's situation:
- Available virtual cash: ₹{cash:,.0f}
- Stocks already owned: {', '.join(owned) if owned else 'None yet — this is their first pick'}

Candidate stocks with live prices:
{json.dumps(stocks, indent=2)}

Pick the SINGLE BEST stock for a beginner to buy right now. Respond ONLY in this JSON format:
{{
  "symbol": "...",
  "name": "...",
  "reason": "2 sentences why this is good for a beginner right now",
  "pros": ["pro 1", "pro 2", "pro 3"],
  "cons": ["con 1", "con 2"],
  "risk_level": "Low / Medium / High"
}}"""

    resp  = llm.invoke([SystemMessage("Respond ONLY with valid JSON."), HumanMessage(prompt)])
    text  = resp.content.strip()
    match = re.search(r"\{.*\}", text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group())
        except Exception:
            pass
    return {"error": "Could not generate recommendation right now."}
