"""
mf_service.py — Mutual Fund Recommendation Engine
==================================================
Data source: mfapi.in (AMFI official NAV data — free, public API)
Fetches real-time NAV history and calculates 1Y / 3Y / 5Y CAGR returns.

Curated list of 20 top Indian mutual funds across risk levels.
Recommendation logic: risk appetite + age + investment horizon.
"""

import asyncio
import httpx
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage, SystemMessage

from config import GROQ_API_KEY, GROQ_MODEL_MAIN

# ── Curated fund catalogue ────────────────────────────────────────────────────
# scheme_code: AMFI scheme code used by mfapi.in
# category   : SEBI category
# risk       : low / moderate / high
# min_sip    : typical minimum SIP amount

FUND_CATALOGUE = [
    # ── Low / Conservative ──────────────────────────────────────────────────
    {
        "scheme_code": 119598,
        "name":        "SBI Bluechip Fund Direct Growth",
        "short":       "SBI Bluechip",
        "house":       "SBI Mutual Fund",
        "category":    "Large Cap",
        "risk":        "low",
        "min_sip":     500,
        "description": "Invests in top 100 Indian companies by market cap. Suitable for conservative equity investors.",
    },
    {
        "scheme_code": 120716,
        "name":        "Axis Bluechip Fund Direct Growth",
        "short":       "Axis Bluechip",
        "house":       "Axis Mutual Fund",
        "category":    "Large Cap",
        "risk":        "low",
        "min_sip":     500,
        "description": "Focus on quality large-cap stocks with strong balance sheets.",
    },
    {
        "scheme_code": 120586,
        "name":        "ICICI Prudential Bluechip Fund Direct Growth",
        "short":       "ICICI Bluechip",
        "house":       "ICICI Prudential",
        "category":    "Large Cap",
        "risk":        "low",
        "min_sip":     100,
        "description": "One of India's largest large-cap funds with consistent returns.",
    },
    {
        "scheme_code": 119775,
        "name":        "Mirae Asset Large Cap Fund Direct Growth",
        "short":       "Mirae Large Cap",
        "house":       "Mirae Asset",
        "category":    "Large Cap",
        "risk":        "low",
        "min_sip":     1000,
        "description": "Quality large-cap fund known for strong risk-adjusted returns.",
    },
    {
        "scheme_code": 119610,
        "name":        "ICICI Prudential Value Discovery Fund Direct Growth",
        "short":       "ICICI Value Discovery",
        "house":       "ICICI Prudential",
        "category":    "Value",
        "risk":        "low",
        "min_sip":     100,
        "description": "Value-oriented fund picking undervalued stocks — suits patient investors.",
    },
    # ── Moderate / Balanced ─────────────────────────────────────────────────
    {
        "scheme_code": 118989,
        "name":        "HDFC Flexi Cap Fund Direct Growth",
        "short":       "HDFC Flexi Cap",
        "house":       "HDFC Mutual Fund",
        "category":    "Flexi Cap",
        "risk":        "moderate",
        "min_sip":     100,
        "description": "Dynamically allocates across large, mid, and small caps.",
    },
    {
        "scheme_code": 125497,
        "name":        "Parag Parikh Flexi Cap Fund Direct Growth",
        "short":       "PPFAS Flexi Cap",
        "house":       "PPFAS Mutual Fund",
        "category":    "Flexi Cap",
        "risk":        "moderate",
        "min_sip":     1000,
        "description": "Unique fund that also invests in global stocks (Google, Amazon). Low churn, value-driven.",
    },
    {
        "scheme_code": 120821,
        "name":        "UTI Flexi Cap Fund Direct Growth",
        "short":       "UTI Flexi Cap",
        "house":       "UTI Mutual Fund",
        "category":    "Flexi Cap",
        "risk":        "moderate",
        "min_sip":     500,
        "description": "One of India's oldest fund houses — diversified allocation across market caps.",
    },
    {
        "scheme_code": 120503,
        "name":        "Kotak Flexi Cap Fund Direct Growth",
        "short":       "Kotak Flexi Cap",
        "house":       "Kotak Mahindra",
        "category":    "Flexi Cap",
        "risk":        "moderate",
        "min_sip":     500,
        "description": "Consistently top-quartile performer in the Flexi Cap category.",
    },
    {
        "scheme_code": 135781,
        "name":        "Canara Robeco Flexi Cap Fund Direct Growth",
        "short":       "Canara Flexi Cap",
        "house":       "Canara Robeco",
        "category":    "Flexi Cap",
        "risk":        "moderate",
        "min_sip":     1000,
        "description": "Balanced flexi cap approach with disciplined risk management.",
    },
    # ── Moderate-High / Multi Cap ────────────────────────────────────────────
    {
        "scheme_code": 119701,
        "name":        "Franklin India Flexi Cap Fund Direct Growth",
        "short":       "Franklin Flexi Cap",
        "house":       "Franklin Templeton",
        "category":    "Flexi Cap",
        "risk":        "moderate",
        "min_sip":     500,
        "description": "Experienced fund house with a bottom-up stock selection approach.",
    },
    {
        "scheme_code": 120594,
        "name":        "Mirae Asset Emerging Bluechip Fund Direct Growth",
        "short":       "Mirae Emerging Bluechip",
        "house":       "Mirae Asset",
        "category":    "Large & Mid Cap",
        "risk":        "moderate",
        "min_sip":     1000,
        "description": "Invests in both established and emerging companies — sweet spot for growth.",
    },
    # ── High / Aggressive ───────────────────────────────────────────────────
    {
        "scheme_code": 119793,
        "name":        "HDFC Mid-Cap Opportunities Fund Direct Growth",
        "short":       "HDFC Mid Cap",
        "house":       "HDFC Mutual Fund",
        "category":    "Mid Cap",
        "risk":        "high",
        "min_sip":     100,
        "description": "One of India's largest mid-cap funds — high return potential, higher volatility.",
    },
    {
        "scheme_code": 120841,
        "name":        "Axis Midcap Fund Direct Growth",
        "short":       "Axis Midcap",
        "house":       "Axis Mutual Fund",
        "category":    "Mid Cap",
        "risk":        "high",
        "min_sip":     500,
        "description": "Quality-focused mid-cap fund with strong long-term track record.",
    },
    {
        "scheme_code": 118825,
        "name":        "Nippon India Small Cap Fund Direct Growth",
        "short":       "Nippon Small Cap",
        "house":       "Nippon India",
        "category":    "Small Cap",
        "risk":        "high",
        "min_sip":     100,
        "description": "Largest small-cap fund in India. Very high risk but exceptional long-term returns.",
    },
    {
        "scheme_code": 120505,
        "name":        "SBI Small Cap Fund Direct Growth",
        "short":       "SBI Small Cap",
        "house":       "SBI Mutual Fund",
        "category":    "Small Cap",
        "risk":        "high",
        "min_sip":     500,
        "description": "High-conviction small-cap portfolio with consistent alpha generation.",
    },
    {
        "scheme_code": 120828,
        "name":        "Quant Small Cap Fund Direct Growth",
        "short":       "Quant Small Cap",
        "house":       "Quant Mutual Fund",
        "category":    "Small Cap",
        "risk":        "high",
        "min_sip":     1000,
        "description": "Quant-driven stock selection — among top performers in small-cap category.",
    },
    {
        "scheme_code": 119234,
        "name":        "DSP Midcap Fund Direct Growth",
        "short":       "DSP Midcap",
        "house":       "DSP Mutual Fund",
        "category":    "Mid Cap",
        "risk":        "high",
        "min_sip":     500,
        "description": "Established mid-cap fund with a diversified portfolio approach.",
    },
    {
        "scheme_code": 120847,
        "name":        "Kotak Emerging Equity Fund Direct Growth",
        "short":       "Kotak Emerging Equity",
        "house":       "Kotak Mahindra",
        "category":    "Mid Cap",
        "risk":        "high",
        "min_sip":     500,
        "description": "Focuses on companies at the cusp of transition from mid to large cap.",
    },
    {
        "scheme_code": 119214,
        "name":        "ICICI Prudential Technology Fund Direct Growth",
        "short":       "ICICI Tech Fund",
        "house":       "ICICI Prudential",
        "category":    "Sectoral - Technology",
        "risk":        "high",
        "min_sip":     100,
        "description": "Pure-play IT sector fund — high concentration but strong India IT tailwinds.",
    },
]

MFAPI_BASE = "https://api.mfapi.in/mf"


# ── NAV fetching ──────────────────────────────────────────────────────────────

async def _fetch_nav_history(client: httpx.AsyncClient, scheme_code: int) -> list:
    """Fetch full NAV history from mfapi.in. Returns list of {date, nav} dicts."""
    try:
        r = await client.get(f"{MFAPI_BASE}/{scheme_code}", timeout=10)
        if r.status_code != 200:
            return []
        data = r.json()
        return data.get("data", [])   # [{date: "DD-MM-YYYY", nav: "123.45"}, ...]
    except Exception:
        return []


def _parse_date(s: str):
    """Parse DD-MM-YYYY → datetime."""
    try:
        return datetime.strptime(s, "%d-%m-%Y")
    except Exception:
        return None


def _nav_on_or_before(history: list, target_date: datetime):
    """Find the NAV closest to (and not after) target_date."""
    best = None
    for entry in history:
        d = _parse_date(entry["date"])
        if d is None:
            continue
        if d <= target_date:
            if best is None or d > _parse_date(best["date"]):
                best = entry
    return best


def _calc_cagr(current_nav: float, past_nav: float, years: float) -> float:
    """CAGR = ((current/past)^(1/years) - 1) × 100"""
    if past_nav <= 0 or years <= 0:
        return None
    try:
        return round(((current_nav / past_nav) ** (1 / years) - 1) * 100, 2)
    except Exception:
        return None


def _build_fund_data(fund_meta: dict, history: list) -> dict:
    """Merge catalogue metadata with live NAV + calculated returns."""
    if not history:
        return None

    now = datetime.now()
    current_entry = history[0]  # mfapi returns newest first
    try:
        current_nav = float(current_entry["nav"])
        nav_date    = current_entry["date"]
    except (ValueError, KeyError):
        return None

    # Reverse list for binary search (oldest first)
    history_asc = list(reversed(history))

    # Calculate CAGR at 1Y, 3Y, 5Y
    returns = {}
    for years in [1, 3, 5]:
        target = now - timedelta(days=years * 365)
        past   = _nav_on_or_before(history_asc, target)
        if past:
            try:
                returns[f"{years}y"] = _calc_cagr(current_nav, float(past["nav"]), years)
            except Exception:
                returns[f"{years}y"] = None
        else:
            returns[f"{years}y"] = None

    return {
        "scheme_code": fund_meta["scheme_code"],
        "name":        fund_meta["name"],
        "short":       fund_meta["short"],
        "house":       fund_meta["house"],
        "category":    fund_meta["category"],
        "risk":        fund_meta["risk"],
        "min_sip":     fund_meta["min_sip"],
        "description": fund_meta["description"],
        "nav":         current_nav,
        "nav_date":    nav_date,
        "return_1y":   returns.get("1y"),
        "return_3y":   returns.get("3y"),
        "return_5y":   returns.get("5y"),
    }


async def get_all_funds() -> list:
    """Fetch live NAV for all 20 funds concurrently. Returns enriched list."""
    async with httpx.AsyncClient() as client:
        tasks = [_fetch_nav_history(client, f["scheme_code"]) for f in FUND_CATALOGUE]
        histories = await asyncio.gather(*tasks, return_exceptions=True)

    result = []
    for fund_meta, history in zip(FUND_CATALOGUE, histories):
        if isinstance(history, Exception) or not history:
            continue
        enriched = _build_fund_data(fund_meta, history)
        if enriched:
            result.append(enriched)

    return result


# ── Recommendation logic ──────────────────────────────────────────────────────

def recommend_funds(all_funds: list, age: int, risk: str, monthly_sip: float, horizon_years: int) -> dict:
    """
    Filter and rank funds for the user's profile.

    Risk mapping:
      low      → large cap / value / flexi (defensive)
      moderate → flexi cap / large & mid cap
      high     → mid cap / small cap / sectoral

    Age adjustments (SEBI thumb-rule):
      ≤ 30    → can take high risk
      31-45   → moderate-high
      46-55   → moderate
      56+     → low (capital preservation)
    """
    # Age-based risk ceiling
    if age >= 56:
        allowed = {"low"}
    elif age >= 46:
        allowed = {"low", "moderate"}
    elif age >= 31:
        allowed = {"low", "moderate", "high"}
    else:
        allowed = {"low", "moderate", "high"}

    risk = risk.lower()
    if risk not in {"low", "moderate", "high"}:
        risk = "moderate"

    # Respect user's chosen risk unless age says otherwise
    if risk == "high" and age >= 56:
        risk = "low"
    elif risk == "high" and age >= 46:
        risk = "moderate"

    # Filter by risk bracket
    risk_order = {"low": 0, "moderate": 1, "high": 2}
    selected_risks = {r for r in {"low", "moderate", "high"} if risk_order[r] <= risk_order[risk] and r in allowed}

    # Prefer the chosen risk, fall back to lower
    primary   = [f for f in all_funds if f["risk"] == risk]
    secondary = [f for f in all_funds if f["risk"] in selected_risks and f["risk"] != risk]

    # Sort by best available return (5Y > 3Y > 1Y)
    def sort_key(f):
        return (f["return_5y"] or f["return_3y"] or f["return_1y"] or 0)

    primary.sort(key=sort_key, reverse=True)
    secondary.sort(key=sort_key, reverse=True)

    # Build top picks: 3 from primary, 2 from secondary (or fill from primary)
    top_picks = (primary[:3] + secondary[:2])[:5]
    if len(top_picks) < 5:
        top_picks = (primary + secondary)[:5]

    return {
        "top5":           top_picks,
        "risk":           risk,
        "age":            age,
        "monthly_sip":    monthly_sip,
        "horizon_years":  horizon_years,
        "total_invested": round(monthly_sip * 12 * horizon_years),
    }


async def get_ai_explanation(rec_data: dict) -> str:
    """Generate a personalised Groq analysis for the recommended funds."""
    top = rec_data["top5"][:3] if rec_data["top5"] else []
    if not top:
        return ""

    top_str = "\n".join(
        f"  {i+1}. {f['name']} ({f['category']}, {f['risk'].upper()} risk)\n"
        f"     1Y: {f['return_1y']}% | 3Y: {f['return_3y']}% | 5Y: {f['return_5y']}% | NAV: ₹{f['nav']}"
        for i, f in enumerate(top)
    )

    prompt = f"""You are an expert Indian mutual fund advisor. A user wants mutual fund recommendations.

Profile:
- Age: {rec_data['age']}
- Risk Appetite: {rec_data['risk'].upper()}
- Monthly SIP: ₹{rec_data['monthly_sip']:,.0f}
- Investment Horizon: {rec_data['horizon_years']} years
- Total Planned Investment: ₹{rec_data['total_invested']:,}

Top Recommendations:
{top_str}

Write a helpful analysis (180-220 words) covering:
1. Why these funds suit this investor's profile (age + risk + horizon)
2. SIP power: estimated corpus if 12% CAGR is achieved (use compound formula)
3. One key risk to be aware of
4. Practical tip (e.g., step-up SIP, stay invested through volatility, ELSS for 80C)

Use ₹ for all amounts. Be specific and encouraging. No markdown headers."""

    def _call():
        llm = ChatGroq(api_key=GROQ_API_KEY, model=GROQ_MODEL_MAIN, temperature=0.4, max_tokens=350)
        return llm.invoke([
            SystemMessage("You are a helpful SEBI-registered Indian mutual fund advisor."),
            HumanMessage(prompt),
        ]).content.strip()

    loop = asyncio.get_event_loop()
    with ThreadPoolExecutor() as pool:
        return await loop.run_in_executor(pool, _call)
