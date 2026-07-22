"""
stock_agent.py — LangGraph Multi-Agent Stock Analysis
======================================================
Hybrid AI Pipeline:
  Technical indicators (pandas, rule-based)
  + FinBERT sentiment (HuggingFace domain NLP)
  + Groq LLM reasoning (llama-3.3-70b)
  + LangGraph Supervisor orchestration
"""

import json, re, time
from typing import Optional, Literal
import pandas as pd
import requests
import yfinance as yf

from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage, ToolMessage
from langchain_core.tools import tool
from langgraph.graph import MessagesState, StateGraph, START, END
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command
from pydantic import BaseModel

from config import GROQ_API_KEY, GROQ_MODEL_MAIN, GROQ_MODEL_FAST, HF_API_KEY, SERP_API_KEY


# ── ReAct worker factory (replaces langgraph.prebuilt.create_react_agent) ──────

def _make_worker(llm, tools: list, system_prompt: str):
    """Build a simple tool-calling ReAct agent as a compiled LangGraph."""
    tool_map = {t.name: t for t in tools}

    def call_model(state: MessagesState):
        msgs = [SystemMessage(system_prompt)] + state["messages"]

        # Collect names of tools already called this turn
        called_names: set = set()
        for m in state["messages"]:
            if hasattr(m, "tool_calls"):
                for tc in (m.tool_calls or []):
                    called_names.add(tc["name"])

        # Determine which tools are still available this round
        remaining = [t for t in tools if t.name not in called_names]

        if not remaining:
            # All tools already called — force a text verdict, no more tool calls
            verdict_sys = SystemMessage(
                "The data has been fetched and is displayed in the UI. "
                "Write a structured verdict using this exact format:\n\n"
                "**Signal:** [BUY / SELL / HOLD] — one sentence why.\n\n"
                "**Key Strengths:**\n- [strength 1]\n- [strength 2]\n\n"
                "**Key Risks:**\n- [risk 1]\n- [risk 2 if applicable]\n\n"
                "**Bottom Line:** [One plain-English sentence a beginner can understand.]\n\n"
                "Do NOT repeat any raw numbers or tables already shown in the cards. Under 150 words."
            )
            try:
                plain = llm.invoke([verdict_sys, *state["messages"]])
            except Exception as ve:
                ve_str = str(ve)
                if "429" in ve_str or "rate limit" in ve_str.lower():
                    try:
                        plain = llm_fast.invoke([verdict_sys, *state["messages"]])
                    except Exception:
                        from langchain_core.messages import AIMessage as _AI
                        plain = _AI(content="Data cards above show the key metrics. ⚠️ AI summary unavailable — model rate-limited. Please retry in 15 seconds.")
                else:
                    raise
            return {"messages": [plain]}

        # Bind ONLY the remaining (uncalled) tools — prevents the model from re-calling done tools
        bound_remaining = llm.bind_tools(remaining)

        def _is_rate_limit(err: str) -> bool:
            return "429" in err or "rate limit" in err.lower() or "ratelimit" in err.lower()

        def _is_tool_err(err: str) -> bool:
            return "failed_generation" in err or ("tool" in err.lower() and not _is_rate_limit(err))

        try:
            return {"messages": [bound_remaining.invoke(msgs)]}
        except Exception as e:
            err_str = str(e)
            if _is_rate_limit(err_str):
                # Wait and retry once before giving up
                time.sleep(12)
                try:
                    return {"messages": [bound_remaining.invoke(msgs)]}
                except Exception:
                    pass  # fall through to fallback below
            if _is_rate_limit(err_str) or _is_tool_err(err_str):
                # Use llm_fast (8b) for fallback — it has a separate, higher rate-limit quota
                # than llm_main (70b) so it's unlikely to also be rate-limited.
                # Calling it properly ensures on_chat_model_stream events fire → tokens stream.
                try:
                    fallback = llm_fast.invoke([
                        SystemMessage(
                            "The primary AI model hit a rate limit. "
                            "Respond in 2 sentences: acknowledge the tool data was fetched "
                            "(if any cards were shown) and tell the user you can give a brief summary, "
                            "or ask them to retry in 15 seconds for a full analysis."
                        ),
                        *state["messages"]
                    ])
                    return {"messages": [fallback]}
                except Exception:
                    # Even llm_fast failed — last resort plain message
                    from langchain_core.messages import AIMessage as _AI
                    return {"messages": [_AI(content=(
                        "⚠️ AI model is briefly rate-limited. "
                        "Please wait 15–20 seconds and retry your question."
                    ))]}
            raise

    # Heavy JSON keys that are useless to the LLM but bloat token count
    _STRIP_KEYS = {"chart_data", "top_articles", "stocks"}

    def _trim_for_llm(raw: str, max_chars: int = 1800) -> str:
        """Remove large array fields and hard-cap the result — LLM doesn't need chart arrays."""
        try:
            d = json.loads(raw)
            for key in _STRIP_KEYS:
                d.pop(key, None)
            # Also strip nested heavy fields in comparison output
            if isinstance(d.get("comparison"), list):
                for s in d["comparison"]:
                    s.pop("chart_data", None)
            trimmed = json.dumps(d)
        except Exception:
            trimmed = raw
        return trimmed[:max_chars]

    def call_tools(state: MessagesState):
        last = state["messages"][-1]
        # Track which tool NAMES have already been called — skip duplicates
        called_names = set()
        for m in state["messages"][:-1]:
            if hasattr(m, "tool_calls"):
                for tc in (m.tool_calls or []):
                    called_names.add(tc["name"])

        results = []
        for tc in last.tool_calls:
            if tc["name"] in called_names:
                results.append(ToolMessage(
                    content=json.dumps({"note": "already fetched, use previous result"}),
                    tool_call_id=tc["id"]
                ))
                continue
            try:
                out = tool_map[tc["name"]].invoke(tc["args"])
            except Exception as e:
                out = f"Tool error: {e}"
            # Store a lean version in LLM context — full data already sent via SSE
            results.append(ToolMessage(content=_trim_for_llm(str(out)), tool_call_id=tc["id"]))
        return {"messages": results}

    def router(state: MessagesState):
        last = state["messages"][-1]
        if getattr(last, "tool_calls", None):
            return "tools"
        return END

    g = StateGraph(MessagesState)
    g.add_node("agent", call_model)
    g.add_node("tools", call_tools)
    g.add_edge(START, "agent")
    g.add_conditional_edges("agent", router)
    g.add_edge("tools", "agent")
    return g.compile()

# Model config — from config.py (env-overridable via .env)
# llm_main → 70b for tool-calling agents (technical, fundamental) — reliable tool use
# llm_fast → 8b for supervisor routing only — structured output, no tool schemas

MEMBERS   = ["technical_analyst", "fundamental_analyst", "sentiment_analyst", "screener_analyst"]
DISCLAIMER = "\n\n*Disclaimer: For educational purposes only. Not financial advice. Consult a SEBI-registered advisor before investing.*"

llm_main = ChatGroq(model=GROQ_MODEL_MAIN, api_key=GROQ_API_KEY, temperature=0.1, streaming=True)
llm_fast = ChatGroq(model=GROQ_MODEL_FAST, api_key=GROQ_API_KEY, temperature=0,   streaming=True)
checkpointer = InMemorySaver()


# ── Utilities ──────────────────────────────────────────────────────────────────

def _yf_search(query: str) -> str:
    """
    Yahoo Finance similarity search — finds the best matching stock symbol.
    Handles company names, partial names, misspellings, and ambiguous tickers.
    """
    try:
        url = (
            "https://query2.finance.yahoo.com/v1/finance/search"
            f"?q={requests.utils.quote(query)}&quotesCount=8&newsCount=0&listsCount=0"
        )
        r = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=8)
        if r.status_code != 200:
            return ""
        quotes = r.json().get("quotes", [])

        # Pass 1: EQUITY with a live price (most reliable)
        for q in quotes:
            sym = q.get("symbol", "")
            if sym and q.get("quoteType") == "EQUITY":
                try:
                    price = getattr(yf.Ticker(sym).fast_info, "last_price", None)
                    if price and float(price) > 0:
                        return sym
                except Exception:
                    pass

        # Pass 2: any EQUITY result (price might be delayed or missing from fast_info)
        for q in quotes:
            sym = q.get("symbol", "")
            if sym and q.get("quoteType") == "EQUITY":
                return sym

        # Pass 3: first result of any type
        if quotes:
            return quotes[0].get("symbol", "")
    except Exception:
        pass
    return ""


def _looks_like_ticker(s: str) -> bool:
    """Heuristic: short, no spaces, only letters/digits/dot/hyphen → likely a ticker."""
    return bool(re.match(r"^[A-Z0-9]{1,6}([.\-][A-Z]{1,3})?$", s.upper().strip()))


def resolve_ticker(ticker: str) -> str:
    """
    Resolve a ticker or company name to a valid Yahoo Finance symbol.

    Strategy:
      - Looks like a ticker (TCS, META, RELIANCE.NS)  → direct lookup → search fallback
      - Looks like a company name (any spaces, commas, long string) → search FIRST (similarity)

    Yahoo Finance search already does fuzzy/similarity matching, so passing
    'silicon labs', 'meta platforms', 'hdfc bank' etc. all resolve correctly.
    """
    raw = ticker.strip()

    if _looks_like_ticker(raw):
        # Fast path for explicit tickers
        clean = re.sub(r"[^A-Z0-9.\-]", "", raw.upper())
        for variant in [clean, clean + ".NS", clean + ".BO"]:
            try:
                price = getattr(yf.Ticker(variant).fast_info, "last_price", None)
                if price and float(price) > 0:
                    return variant
            except Exception:
                pass

    # For company names (or failed ticker lookup) — use Yahoo search (similarity-based)
    found = _yf_search(raw)
    if found:
        return found

    # Absolute last resort
    clean = re.sub(r"[^A-Z0-9]", "", raw.upper())
    return (clean or "UNKNOWN") + ".NS"


def _rsi(s: pd.Series, n=14) -> Optional[float]:
    d = s.diff()
    g = d.where(d > 0, 0.0).ewm(com=n-1, adjust=False).mean()
    l = (-d.where(d < 0, 0.0)).ewm(com=n-1, adjust=False).mean()
    v = (100 - 100 / (1 + g / l.replace(0, float("nan")))).iloc[-1]
    return round(float(v), 2) if pd.notna(v) else None


def _macd(s: pd.Series):
    ml = s.ewm(span=12, adjust=False).mean() - s.ewm(span=26, adjust=False).mean()
    sg = ml.ewm(span=9, adjust=False).mean()
    return round(float(ml.iloc[-1]), 4), round(float(sg.iloc[-1]), 4), round(float((ml-sg).iloc[-1]), 4)


def _bb(s: pd.Series, w=20):
    m = s.rolling(w).mean()
    d = s.rolling(w).std()
    return round(float((m+2*d).iloc[-1]), 2), round(float(m.iloc[-1]), 2), round(float((m-2*d).iloc[-1]), 2)


_fx_cache: dict = {}   # simple in-process cache to avoid repeated FX fetches

def _to_inr(price: float, currency: str) -> float | None:
    """Convert a price in any currency to INR using live Yahoo Finance FX rate."""
    if not price or currency == "INR":
        return None
    pair = f"{currency}INR=X"
    if pair not in _fx_cache:
        try:
            rate = getattr(yf.Ticker(pair).fast_info, "last_price", None)
            if rate and float(rate) > 0:
                _fx_cache[pair] = round(float(rate), 4)
        except Exception:
            pass
    rate = _fx_cache.get(pair)
    return round(price * rate, 2) if rate else None


def finbert(text: str) -> dict:
    if not HF_API_KEY:
        return {"label": "neutral", "score": 0.5}
    try:
        r = requests.post(
            "https://router.huggingface.co/hf-inference/models/ProsusAI/finbert",
            headers={"Authorization": f"Bearer {HF_API_KEY}"},
            json={"inputs": text[:512]}, timeout=10
        )
        if r.status_code == 200:
            data = r.json()
            scores = data[0] if isinstance(data[0], list) else data
            best = max(scores, key=lambda x: x.get("score", 0))
            return {"label": best["label"].lower(), "score": round(best["score"], 4)}
    except Exception:
        pass
    return {"label": "neutral", "score": 0.5}


# ── Tools ──────────────────────────────────────────────────────────────────────

@tool
def get_stock_quote(ticker: str) -> str:
    """Real-time quote: price, change%, day high/low, 52w range, volume, market cap (Cr), sector.
    ticker: stock ticker symbol OR company name (e.g. 'Silicon Labs', 'Reliance Industries')."""
    t = resolve_ticker(ticker)
    try:
        info = yf.Ticker(t).info
        cur  = info.get("currentPrice") or info.get("regularMarketPrice")
        prev = info.get("previousClose") or info.get("regularMarketPreviousClose")
        chg  = round((cur - prev) / prev * 100, 2) if (cur and prev and prev != 0) else 0.0
        currency = info.get("currency", "INR")
        price = round(cur, 2) if cur else "N/A"
        return json.dumps({
            "ticker": t, "name": info.get("longName", t),
            "price": price, "inr_price": _to_inr(cur, currency),
            "change_pct": chg,
            "day_high": info.get("dayHigh"), "day_low": info.get("dayLow"),
            "52w_high": info.get("fiftyTwoWeekHigh"), "52w_low": info.get("fiftyTwoWeekLow"),
            "volume": info.get("volume"), "avg_volume": info.get("averageVolume"),
            "market_cap_cr": round(info.get("marketCap", 0)/1e7, 2) if info.get("marketCap") else "N/A",
            "sector": info.get("sector", "N/A"), "currency": currency,
        }, default=str)
    except Exception as e:
        return json.dumps({"error": str(e), "ticker": t})


@tool
def get_historical_data(ticker: str, period: str = "6mo") -> str:
    """Historical OHLCV: total return%, annual volatility, max drawdown, trend, full chart data for all sessions.
    ticker: stock ticker symbol OR company name (e.g. 'Silicon Labs', 'Infosys')."""
    t = resolve_ticker(ticker)
    try:
        hist = yf.Ticker(t).history(period=period)
        if hist.empty:
            return json.dumps({"error": "No data", "ticker": t})
        c = hist["Close"]
        ret = c.pct_change().dropna()
        sp, ep = round(float(c.iloc[0]), 2), round(float(c.iloc[-1]), 2)
        total  = round((ep - sp) / sp * 100, 2)
        # Full chart data — all sessions (for interactive line chart)
        chart_data = (hist[["Close","Volume"]].round(2)
                      .reset_index()
                      .assign(Date=lambda df: df["Date"].dt.strftime("%Y-%m-%d"))
                      [["Date","Close","Volume"]]
                      .to_dict(orient="records"))
        high_row = hist["Close"].idxmax()
        return json.dumps({
            "ticker": t, "period": period,
            "start_price": sp, "end_price": ep,
            "total_return_pct": total,
            "annual_volatility_pct": round(float(ret.std()) * (252**0.5) * 100, 2),
            "max_drawdown_pct": round(float(((c/c.cummax())-1).min())*100, 2),
            "trend": "Bullish" if total > 0 else "Bearish",
            "period_high": round(float(hist["Close"].max()), 2),
            "period_high_date": str(high_row.date()) if hasattr(high_row, "date") else str(high_row)[:10],
            "period_low":  round(float(hist["Close"].min()), 2),
            "chart_data": chart_data,
        }, default=str)
    except Exception as e:
        return json.dumps({"error": str(e)})


@tool
def get_technical_indicators(ticker: str) -> str:
    """RSI-14, MACD, Bollinger Bands, SMA20/50/200, EMA9/21, volume ratio, support/resistance, BUY/SELL/HOLD signal.
    ticker: stock ticker symbol OR company name (e.g. 'Silicon Labs', 'TCS')."""
    t = resolve_ticker(ticker)
    try:
        hist = yf.Ticker(t).history(period="1y")
        if len(hist) < 30:
            return json.dumps({"error": "Insufficient data"})
        c, v = hist["Close"], hist["Volume"]
        rsi            = _rsi(c)
        ml, sg, mh     = _macd(c)
        bbu, bbm, bbl  = _bb(c)
        price          = round(float(c.iloc[-1]), 2)
        sma20, sma50   = round(float(c.rolling(20).mean().iloc[-1]),2), round(float(c.rolling(50).mean().iloc[-1]),2)
        sma200         = round(float(c.rolling(200).mean().iloc[-1]),2) if len(c)>=200 else None
        ema9, ema21    = round(float(c.ewm(span=9).mean().iloc[-1]),2), round(float(c.ewm(span=21).mean().iloc[-1]),2)
        avg_v          = float(v.rolling(20).mean().iloc[-1])
        vol_ratio      = round(int(v.iloc[-1]) / avg_v, 2) if avg_v > 0 else 1.0
        pivot          = round(float((hist["High"].iloc[-1]+hist["Low"].iloc[-1]+c.iloc[-1])/3),2)

        sigs = []
        if rsi:
            sigs.append({"s":"BUY","src":"RSI_OVERSOLD"} if rsi<30 else {"s":"SELL","src":"RSI_OVERBOUGHT"} if rsi>70 else {"s":"HOLD","src":"RSI_NEUTRAL"})
        sigs.append({"s":"BUY","src":"MACD_BULLISH"} if mh>0 else {"s":"SELL","src":"MACD_BEARISH"})
        if sma200:
            if price>sma50>sma200:   sigs.append({"s":"BUY", "src":"GOLDEN_CROSS_ZONE"})
            elif price<sma50<sma200: sigs.append({"s":"SELL","src":"DEATH_CROSS_ZONE"})
        if price<bbl:  sigs.append({"s":"BUY", "src":"BB_OVERSOLD"})
        elif price>bbu: sigs.append({"s":"SELL","src":"BB_OVERBOUGHT"})
        buys  = sum(1 for s in sigs if s["s"]=="BUY")
        sells = sum(1 for s in sigs if s["s"]=="SELL")

        return json.dumps({
            "ticker": t, "price": price, "rsi_14": rsi,
            "macd": {"line":ml,"signal":sg,"histogram":mh,"trend":"Bullish" if ml>sg else "Bearish"},
            "bollinger": {"upper":bbu,"mid":bbm,"lower":bbl},
            "ma": {"sma20":sma20,"sma50":sma50,"sma200":sma200,"ema9":ema9,"ema21":ema21},
            "volume": {"ratio":vol_ratio,"interpretation":"High" if vol_ratio>1.5 else "Normal"},
            "support_resistance": {"pivot":pivot,"support":round(2*pivot-float(hist["High"].iloc[-1]),2),"resistance":round(2*pivot-float(hist["Low"].iloc[-1]),2)},
            "signals": sigs, "buy":buys, "sell":sells,
            "overall": "BUY" if buys>sells else "SELL" if sells>buys else "HOLD",
        }, default=str)
    except Exception as e:
        return json.dumps({"error": str(e)})


@tool
def get_fundamental_data(ticker: str) -> str:
    """P/E, P/B, EV/EBITDA, ROE, margins, D/E, Graham Number, margin of safety, dividend yield.
    ticker: stock ticker symbol OR company name (e.g. 'Silicon Labs', 'HDFC Bank')."""
    t = resolve_ticker(ticker)
    try:
        info  = yf.Ticker(t).info
        eps, bvps = info.get("trailingEps"), info.get("bookValue")
        price     = info.get("currentPrice") or info.get("regularMarketPrice")
        graham = round((22.5*eps*bvps)**0.5,2) if (eps and bvps and eps>0 and bvps>0) else None
        mos    = round((graham-price)/graham*100,2) if (graham and price and price>0) else None
        p = lambda v: round(v*100,2) if v else None
        return json.dumps({
            "ticker":t,"name":info.get("longName"),"sector":info.get("sector"),
            "valuation":{"pe":info.get("trailingPE"),"fwd_pe":info.get("forwardPE"),"pb":info.get("priceToBook"),"ev_ebitda":info.get("enterpriseToEbitda"),"peg":info.get("pegRatio")},
            "profitability":{"roe_pct":p(info.get("returnOnEquity")),"roa_pct":p(info.get("returnOnAssets")),"gross_margin_pct":p(info.get("grossMargins")),"net_margin_pct":p(info.get("profitMargins"))},
            "health":{"debt_equity":info.get("debtToEquity"),"current_ratio":info.get("currentRatio")},
            "growth":{"rev_growth_pct":p(info.get("revenueGrowth")),"eps_trailing":eps,"eps_forward":info.get("forwardEps")},
            "dividend":{"yield_pct":p(info.get("dividendYield"))},
            "intrinsic":{"graham":graham,"price":price,"mos_pct":mos,"verdict":"Undervalued" if (mos and mos>20) else "Fairly Valued" if (mos and mos>0) else "Overvalued" if mos is not None else "N/A"},
        }, default=str)
    except Exception as e:
        return json.dumps({"error": str(e)})


@tool
def get_balance_sheet(ticker: str) -> str:
    """Latest balance sheet and income statement highlights.
    ticker: stock ticker symbol OR company name (e.g. 'Silicon Labs', 'Wipro')."""
    t = resolve_ticker(ticker)
    try:
        s = yf.Ticker(t)
        res = {}
        if not s.balance_sheet.empty:
            col = s.balance_sheet.iloc[:,0]
            res["balance_sheet"] = {"date":str(s.balance_sheet.columns[0].date()),"total_assets":col.get("Total Assets"),"equity":col.get("Stockholders Equity"),"total_debt":col.get("Total Debt"),"cash":col.get("Cash And Cash Equivalents")}
        if not s.income_stmt.empty:
            col = s.income_stmt.iloc[:,0]
            res["income"] = {"date":str(s.income_stmt.columns[0].date()),"revenue":col.get("Total Revenue"),"gross_profit":col.get("Gross Profit"),"net_income":col.get("Net Income"),"ebitda":col.get("EBITDA")}
        return json.dumps(res, default=str)
    except Exception as e:
        return json.dumps({"error": str(e)})


@tool
def get_news_sentiment(company_name: str, ticker: str = "") -> str:
    """FinBERT sentiment on latest news. Returns per-article labels, distribution, reputation score 0-100."""
    resolved = resolve_ticker(ticker) if ticker else ""
    articles, dist = [], {"positive":0,"neutral":0,"negative":0}

    if SERP_API_KEY:
        try:
            from serpapi import Client
            res = Client(api_key=SERP_API_KEY).search({"engine":"google_news","q":company_name+" stock","gl":"in","hl":"en"})
            for a in res.get("news_results",[])[:6]:
                s = finbert(a.get("title",""))
                dist[s["label"]] = dist.get(s["label"],0)+1
                articles.append({"title":a.get("title"),"source":a.get("source",{}).get("name"),"date":a.get("date"),"sentiment":s["label"],"confidence":s["score"],"link":a.get("link")})
        except Exception:
            pass

    if not articles and resolved:
        try:
            for a in (yf.Ticker(resolved).news or [])[:6]:
                s = finbert(a.get("title",""))
                dist[s["label"]] = dist.get(s["label"],0)+1
                articles.append({"title":a.get("title"),"source":a.get("publisher"),"sentiment":s["label"],"confidence":s["score"]})
        except Exception:
            pass

    total = max(len(articles),1)
    rep   = round((dist.get("positive",0)*100 + dist.get("neutral",0)*50)/total,1)
    return json.dumps({
        "company":company_name,"model":"FinBERT (ProsusAI/finbert)",
        "articles":len(articles),"distribution":{k:round(v/total*100,1) for k,v in dist.items()},
        "reputation_score":rep,"verdict":"Positive" if rep>65 else "Negative" if rep<35 else "Mixed",
        "top_articles":articles[:5],
    }, default=str)


@tool
def screen_stocks_by_strategy(strategy: str) -> str:
    """Screener.in strategy screening. Strategies: Momentum-Trading, swing-trading, Day-trading, Position-trading, Scalping, Long-term-investment."""
    URLS = {
        "Day-trading":          "https://www.screener.in/screens/481424/best-companies-for-intraday/?order=asc",
        "Momentum-Trading":     "https://www.screener.in/screens/805502/best-momentum-stocks/",
        "Long-term-investment": "https://www.screener.in/screens/779133/best-stock-for-long-term-investment/",
        "Scalping":             "https://www.screener.in/screens/611041/scalping-picks/",
        "Position-trading":     "https://www.screener.in/screens/283302/stocks-for-positional-trade",
        "swing-trading":        "https://www.screener.in/screens/195637/swing-trading-growth-stocks",
    }
    url = URLS.get(strategy)
    if not url:
        return json.dumps({"error": f"Unknown strategy. Valid: {list(URLS.keys())}"})
    try:
        from bs4 import BeautifulSoup
        r    = requests.get(url, headers={"User-Agent":"Mozilla/5.0","Referer":"https://www.screener.in/"}, timeout=15)
        soup = BeautifulSoup(r.text,"html.parser")
        tbl  = soup.find("table")
        if not tbl:
            return json.dumps({"error": "Table not found"})
        rows   = tbl.find_all("tr")
        cols   = [th.text.strip() for th in rows[0].find_all("th")]
        stocks = []
        for row in rows[1:8]:
            cells = [td.text.strip() for td in row.find_all("td")]
            a     = row.find("a", href=True)
            sym   = "N/A"
            if a:
                m = re.search(r"/company/([^/\d][^/]+)(?:/|$)", a["href"])
                if m: sym = m.group(1).upper()+".NS"
            stocks.append({"symbol":sym,"metrics":dict(zip(cols,cells))})
        return json.dumps({"strategy":strategy,"found":len(stocks),"stocks":stocks}, default=str)
    except Exception as e:
        return json.dumps({"error": str(e)})


@tool
def compare_stocks(ticker1: str, ticker2: str) -> str:
    """Side-by-side comparison of two stocks: price, P/E, P/B, ROE, margins, growth, Graham Number.
    Use this when the user asks to compare two specific companies (e.g. 'compare NVDA and AMD')."""
    def _fetch(ticker: str) -> dict:
        t = resolve_ticker(ticker)
        try:
            info  = yf.Ticker(t).info
            price = info.get("currentPrice") or info.get("regularMarketPrice")
            prev  = info.get("previousClose") or info.get("regularMarketPreviousClose")
            chg   = round((price - prev) / prev * 100, 2) if (price and prev and prev != 0) else None
            eps   = info.get("trailingEps")
            bvps  = info.get("bookValue")
            graham = round((22.5 * eps * bvps) ** 0.5, 2) if (eps and bvps and eps > 0 and bvps > 0) else None
            mos    = round((graham - price) / graham * 100, 2) if (graham and price and price > 0) else None
            p = lambda v: round(v * 100, 2) if v else None
            currency = info.get("currency", "USD")
            price_rounded = round(price, 2) if price else None
            return {
                "ticker": t, "name": info.get("longName", t),
                "sector": info.get("sector", ""), "currency": currency,
                "price": price_rounded, "inr_price": _to_inr(price, currency), "change_pct": chg,
                "mktcap": info.get("marketCap"),
                "pe": info.get("trailingPE"), "fwd_pe": info.get("forwardPE"),
                "pb": info.get("priceToBook"), "ev_ebitda": info.get("enterpriseToEbitda"),
                "roe_pct": p(info.get("returnOnEquity")),
                "net_margin_pct": p(info.get("profitMargins")),
                "gross_margin_pct": p(info.get("grossMargins")),
                "rev_growth_pct": p(info.get("revenueGrowth")),
                "eps": eps, "fwd_eps": info.get("forwardEps"),
                "debt_equity": info.get("debtToEquity"),
                "current_ratio": info.get("currentRatio"),
                "graham": graham, "mos_pct": mos,
                "verdict": "Undervalued" if (mos and mos > 20) else "Overvalued" if mos is not None else "N/A",
            }
        except Exception as e:
            return {"ticker": t, "error": str(e)}

    s1, s2 = _fetch(ticker1), _fetch(ticker2)
    return json.dumps({"type": "comparison", "stocks": [s1, s2]}, default=str)


@tool
def compare_sector_peers(ticker: str) -> str:
    """Compare any stock (Indian or global) against its top sector peers using P/E, P/B, ROE, market cap.
    Works for NSE/BSE Indian stocks AND global stocks (NASDAQ/NYSE). ticker: stock ticker or company name."""
    # Indian sector peers (NSE)
    INDIAN_PEERS = {
        "Technology":         ["TCS.NS","INFY.NS","WIPRO.NS","HCLTECH.NS","TECHM.NS"],
        "Financial Services": ["HDFCBANK.NS","ICICIBANK.NS","KOTAKBANK.NS","AXISBANK.NS","SBIN.NS"],
        "Consumer Defensive": ["HINDUNILVR.NS","NESTLEIND.NS","BRITANNIA.NS","DABUR.NS"],
        "Energy":             ["RELIANCE.NS","ONGC.NS","BPCL.NS","IOC.NS","GAIL.NS"],
        "Healthcare":         ["SUNPHARMA.NS","CIPLA.NS","DRREDDY.NS","LUPIN.NS","DIVISLAB.NS"],
        "Consumer Cyclical":  ["MARUTI.NS","TATAMOTORS.NS","BAJAJ-AUTO.NS","EICHERMOT.NS"],
        "Basic Materials":    ["TATASTEEL.NS","HINDALCO.NS","JSWSTEEL.NS","VEDL.NS"],
        "Industrials":        ["LT.NS","SIEMENS.NS","ABB.NS","BHEL.NS"],
    }
    # Global sector peers (US market)
    GLOBAL_PEERS = {
        "Semiconductors":           ["NVDA","AMD","INTC","QCOM","MRVL","AVGO","TXN","AMAT","LRCX","SWKS"],
        "Semiconductor Equipment":  ["AMAT","LRCX","KLAC","ASML","TER"],
        "Technology":               ["AAPL","MSFT","GOOGL","META","AMZN","TSLA","ORCL","IBM","CRM"],
        "Software—Application":     ["CRM","NOW","ADBE","ORCL","SAP","INTU","WDAY","VEEV"],
        "Software—Infrastructure":  ["MSFT","ORCL","VMW","PANW","CRWD","ZS","FTNT"],
        "Communication Services":   ["META","GOOGL","NFLX","DIS","CMCSA","T","VZ","SNAP"],
        "Consumer Electronics":     ["AAPL","SONY","SNE","HPQ","DELL","LOGI"],
        "Internet Content & Information": ["GOOGL","META","NFLX","SNAP","PINS","TWTR"],
        "Biotechnology":            ["MRNA","BNTX","REGN","VRTX","BIIB","AMGN","GILD"],
        "Drug Manufacturers":       ["JNJ","PFE","MRK","LLY","ABBV","BMY","AZN"],
        "Financial Services":       ["JPM","BAC","GS","MS","WFC","C","BLK","AXP"],
        "Aerospace & Defense":      ["LMT","RTX","BA","NOC","GD","LHX"],
        "Auto Manufacturers":       ["TSLA","GM","F","TM","HMC","STLA","NIO","RIVN"],
        "Oil & Gas":                ["XOM","CVX","COP","SLB","BKR","HAL","OXY","BP"],
        "Retail":                   ["AMZN","WMT","TGT","COST","HD","LOW","NKE"],
    }

    t = resolve_ticker(ticker)
    try:
        info   = yf.Ticker(t).info
        sector = info.get("sector", "")
        is_indian = t.endswith(".NS") or t.endswith(".BO")

        # Pick peer list — prefer Indian list for Indian stocks, global for others
        if is_indian:
            peers = INDIAN_PEERS.get(sector, [])
        else:
            # Try exact sector match, then partial match
            peers = GLOBAL_PEERS.get(sector, [])
            if not peers:
                for key in GLOBAL_PEERS:
                    if sector.lower() in key.lower() or key.lower() in sector.lower():
                        peers = GLOBAL_PEERS[key]
                        break

        # Exclude the stock itself from peers
        base_sym = t.replace(".NS","").replace(".BO","")
        peers = [p for p in peers if p.replace(".NS","").replace(".BO","") != base_sym]

        rows = []
        for p in peers[:6]:
            try:
                pi = yf.Ticker(p).info
                mktcap = pi.get("marketCap", 0)
                roe    = pi.get("returnOnEquity")
                rows.append({
                    "ticker":   p,
                    "name":     pi.get("longName", p),
                    "pe":       pi.get("trailingPE"),
                    "pb":       pi.get("priceToBook"),
                    "roe_pct":  round(roe * 100, 2) if roe else None,
                    # For global stocks show market cap in billions $, for Indian in Cr ₹
                    "mktcap":   round(mktcap / 1e9, 1) if not is_indian else round(mktcap / 1e7, 0),
                    "mktcap_unit": "B USD" if not is_indian else "Cr INR",
                })
            except Exception:
                pass

        return json.dumps({
            "ticker": t, "sector": sector, "peers": rows,
            "market": "IN" if is_indian else "US/Global"
        }, default=str)
    except Exception as e:
        return json.dumps({"error": str(e)})


# ── Agents ─────────────────────────────────────────────────────────────────────

_CTX_NOTE = (
    " You have access to the full conversation history. "
    "For follow-up questions, answer from prior context first — only call tools "
    "if new or updated data is explicitly needed."
)

_TICKER_NOTE = (
    " Pass the company name or ticker exactly as the user said it — the tool auto-resolves it."
)

_VERDICT_RULE = (
    " The data cards above already show the raw numbers — DO NOT repeat them."
    " After the cards, write a structured analysis in this exact format:\n\n"
    "**Signal:** [BUY / SELL / HOLD] — one sentence why.\n\n"
    "**Key Strengths:**\n"
    "- [strength 1]\n"
    "- [strength 2]\n"
    "- [strength 3 if applicable]\n\n"
    "**Key Risks:**\n"
    "- [risk 1]\n"
    "- [risk 2 if applicable]\n\n"
    "**Bottom Line:** [One plain-English sentence a beginner can understand. Explain what this means for someone new to investing.]\n\n"
    "Keep the entire response under 200 words. No tables. No raw numbers already in cards."
)

technical_agent = _make_worker(llm_main,
    [get_stock_quote, get_technical_indicators, get_historical_data],
    "You are a stock technical analyst. Follow these rules strictly:\n"
    "1. For simple price/quote/value queries ('current price', 'what is X trading at', 'stock value', 'how much is X'): "
    "call ONLY get_stock_quote. Do NOT call get_technical_indicators.\n"
    "2. For technical analysis/signal queries ('analyse', 'RSI', 'MACD', 'should I buy', 'BUY/SELL signal', 'technical'): "
    "call get_stock_quote FIRST, then get_technical_indicators.\n"
    "3. For chart/history queries ('chart', 'visualize', 'plot', 'history', 'price history', 'trend over time'): "
    "call ONLY get_historical_data.\n"
    "Never call more tools than required for the user's specific question."
    + _VERDICT_RULE + _TICKER_NOTE + _CTX_NOTE)

fundamental_agent = _make_worker(llm_main,
    [get_fundamental_data, compare_stocks, compare_sector_peers],
    "You are a stock fundamental analyst. "
    "For ONE stock (valuation, P/E, Graham Number): call get_fundamental_data only. "
    "For comparing TWO named stocks: call compare_stocks(ticker1, ticker2) once. "
    "For 'sector peers' / 'compare with peers' / 'industry comparison': call compare_sector_peers once. "
    "Never call get_balance_sheet unless explicitly asked for balance sheet. "
    + _VERDICT_RULE + _TICKER_NOTE + _CTX_NOTE)

sentiment_agent = _make_worker(llm_fast,
    [get_news_sentiment],
    "You are a news sentiment analyst. Call get_news_sentiment once. "
    "After the sentiment card, write:\n"
    "**Sentiment Signal:** [POSITIVE / NEGATIVE / NEUTRAL]\n\n"
    "**What the news says:**\n- [key theme 1]\n- [key theme 2]\n\n"
    "**What this means for investors:** [one plain-English sentence]\n"
    + _TICKER_NOTE + _CTX_NOTE)

screener_agent = _make_worker(llm_main,
    [screen_stocks_by_strategy],
    "You are a stock screener. Call screen_stocks_by_strategy once. "
    "After the screener card, write:\n\n"
    "**Top Picks & Why:**\n"
    "- **[Stock 1]**: [one-line reason why it qualifies]\n"
    "- **[Stock 2]**: [one-line reason]\n"
    "- **[Stock 3]**: [one-line reason]\n\n"
    "**Strategy Overview:** [1-2 sentences explaining what this strategy looks for in simple terms]\n"
    + _CTX_NOTE)

SUPERVISOR_PROMPT = """Route the user's message to the right specialist. Reply ONLY with JSON.

Routes:
- price / quote / current price / stock value / signal / RSI / MACD / technical / chart / history → technical_analyst
- P/E / valuation / undervalued / Graham / fundamental / earnings / balance sheet → fundamental_analyst
- sector peers / compare with peers / industry comparison / peer comparison / similar stocks → fundamental_analyst
- compare X and Y / X vs Y (two named stocks) → fundamental_analyst
- news / sentiment / headlines / reputation → sentiment_analyst
- screen / momentum / swing / day trading / best stocks (no specific stock named) → screener_analyst
- "full analysis / analyse / deep dive" → technical_analyst first, then fundamental_analyst, then FINISH

Rules:
- "full analysis" = max 2 specialists (technical + fundamental). Do NOT auto-add sentiment.
- NEVER call screener for a named stock question.
- simple price/signal/overview questions = technical_analyst → FINISH only.
- peer/sector comparison for a named stock = fundamental_analyst → FINISH only.

JSON: {"next": "specialist_name_or_FINISH"}"""


class _Router(BaseModel):
    next: Literal["technical_analyst","fundamental_analyst","sentiment_analyst","screener_analyst","FINISH"]

class AgentState(MessagesState):
    next: str

_FULL_ANALYSIS_KEYWORDS = {"full analysis", "analyse", "analyze", "deep dive", "complete report", "detailed"}

def supervisor_node(state: AgentState) -> Command[Literal["technical_analyst","fundamental_analyst","sentiment_analyst","screener_analyst","__end__"]]:
    messages = state["messages"]

    # Count specialist responses since last human message
    specialists_done = 0
    last_user_content = ""
    for m in reversed(messages):
        if isinstance(m, HumanMessage):
            last_user_content = m.content.lower()
            break
        if not isinstance(m, (HumanMessage, ToolMessage)) and getattr(m, "content", ""):
            specialists_done += 1

    is_full_analysis = any(kw in last_user_content for kw in _FULL_ANALYSIS_KEYWORDS)
    max_allowed = 2 if is_full_analysis else 1  # full analysis = technical + fundamental only

    # Hard stop — never let the LLM over-route
    if specialists_done >= max_allowed:
        return Command(goto=END)

    decision = llm_fast.with_structured_output(_Router).invoke(
        [SystemMessage(SUPERVISOR_PROMPT)] + messages
    )
    return Command(goto=END if decision.next == "FINISH" else decision.next)

def _worker(agent, name):
    def node(state: AgentState) -> Command[Literal["supervisor"]]:
        result = agent.invoke(state)
        return Command(update={"messages": result["messages"]}, goto="supervisor")
    node.__name__ = name
    return node

MEMBERS = ["technical_analyst", "fundamental_analyst", "sentiment_analyst", "screener_analyst"]

builder = StateGraph(AgentState)
builder.add_node("supervisor",          supervisor_node)
builder.add_node("technical_analyst",   _worker(technical_agent,   "technical_analyst"))
builder.add_node("fundamental_analyst", _worker(fundamental_agent, "fundamental_analyst"))
builder.add_node("sentiment_analyst",   _worker(sentiment_agent,   "sentiment_analyst"))
builder.add_node("screener_analyst",    _worker(screener_agent,    "screener_analyst"))
builder.add_edge(START, "supervisor")

analysis_graph = builder.compile(checkpointer=checkpointer)
