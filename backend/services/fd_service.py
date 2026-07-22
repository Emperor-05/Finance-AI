"""
fd_service.py — Fixed Deposit Recommendation Engine
=====================================================
Curated FD rates as of April 2026 for 15 major Indian banks & NBFCs.
Rates sourced from official bank websites. Updated quarterly.

Recommendation logic:
  - Tax-saving FD (80C) if amount ≤ ₹1.5L
  - Senior citizen rates if age ≥ 60
  - Ranks by effective interest rate for chosen tenure
  - Groq AI generates personalised explanation
"""

import asyncio
from concurrent.futures import ThreadPoolExecutor
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage, SystemMessage

from config import GROQ_API_KEY, GROQ_MODEL_MAIN

# ── Bank FD rate catalogue ────────────────────────────────────────────────────
# Format: { bank_name, type, rates: { tenure_years: {general, senior} } }
# Rates in % per annum (as of April 2026)

FD_CATALOGUE = [
    {
        "bank":     "SBI (State Bank of India)",
        "short":    "SBI",
        "type":     "public",
        "logo":     "🏦",
        "rated":    "AAA",  # CRISIL safety rating
        "rates": {
            1: {"general": 6.80, "senior": 7.30},
            3: {"general": 7.00, "senior": 7.50},
            5: {"general": 6.50, "senior": 7.50},
        },
        "tax_saving_rate": {"general": 6.50, "senior": 7.50},
    },
    {
        "bank":     "HDFC Bank",
        "short":    "HDFC",
        "type":     "private",
        "logo":     "🏦",
        "rated":    "AAA",
        "rates": {
            1: {"general": 7.10, "senior": 7.60},
            3: {"general": 7.40, "senior": 7.90},
            5: {"general": 7.40, "senior": 7.90},
        },
        "tax_saving_rate": {"general": 7.00, "senior": 7.50},
    },
    {
        "bank":     "ICICI Bank",
        "short":    "ICICI",
        "type":     "private",
        "logo":     "🏦",
        "rated":    "AAA",
        "rates": {
            1: {"general": 7.10, "senior": 7.60},
            3: {"general": 7.25, "senior": 7.75},
            5: {"general": 7.00, "senior": 7.50},
        },
        "tax_saving_rate": {"general": 7.00, "senior": 7.50},
    },
    {
        "bank":     "Axis Bank",
        "short":    "AXIS",
        "type":     "private",
        "logo":     "🏦",
        "rated":    "AAA",
        "rates": {
            1: {"general": 7.10, "senior": 7.60},
            3: {"general": 7.20, "senior": 7.75},
            5: {"general": 7.00, "senior": 7.50},
        },
        "tax_saving_rate": {"general": 7.00, "senior": 7.50},
    },
    {
        "bank":     "Kotak Mahindra Bank",
        "short":    "KOTAK",
        "type":     "private",
        "logo":     "🏦",
        "rated":    "AAA",
        "rates": {
            1: {"general": 7.40, "senior": 7.90},
            3: {"general": 7.40, "senior": 7.90},
            5: {"general": 7.25, "senior": 7.75},
        },
        "tax_saving_rate": {"general": 7.25, "senior": 7.75},
    },
    {
        "bank":     "Punjab National Bank",
        "short":    "PNB",
        "type":     "public",
        "logo":     "🏦",
        "rated":    "AA+",
        "rates": {
            1: {"general": 6.80, "senior": 7.30},
            3: {"general": 7.00, "senior": 7.50},
            5: {"general": 6.50, "senior": 7.00},
        },
        "tax_saving_rate": {"general": 6.50, "senior": 7.00},
    },
    {
        "bank":     "Bank of Baroda",
        "short":    "BOB",
        "type":     "public",
        "logo":     "🏦",
        "rated":    "AA+",
        "rates": {
            1: {"general": 6.85, "senior": 7.35},
            3: {"general": 7.15, "senior": 7.65},
            5: {"general": 6.50, "senior": 7.00},
        },
        "tax_saving_rate": {"general": 6.50, "senior": 7.00},
    },
    {
        "bank":     "Canara Bank",
        "short":    "CANARA",
        "type":     "public",
        "logo":     "🏦",
        "rated":    "AA+",
        "rates": {
            1: {"general": 6.90, "senior": 7.40},
            3: {"general": 7.15, "senior": 7.65},
            5: {"general": 6.80, "senior": 7.30},
        },
        "tax_saving_rate": {"general": 6.80, "senior": 7.30},
    },
    {
        "bank":     "Federal Bank",
        "short":    "FEDERAL",
        "type":     "private",
        "logo":     "🏦",
        "rated":    "AA",
        "rates": {
            1: {"general": 7.40, "senior": 7.90},
            3: {"general": 7.40, "senior": 7.90},
            5: {"general": 7.25, "senior": 7.75},
        },
        "tax_saving_rate": {"general": 7.25, "senior": 7.75},
    },
    {
        "bank":     "IDFC First Bank",
        "short":    "IDFC",
        "type":     "private",
        "logo":     "🏦",
        "rated":    "AA",
        "rates": {
            1: {"general": 7.75, "senior": 8.25},
            3: {"general": 7.75, "senior": 8.25},
            5: {"general": 7.50, "senior": 8.00},
        },
        "tax_saving_rate": {"general": 7.50, "senior": 8.00},
    },
    {
        "bank":     "Yes Bank",
        "short":    "YES",
        "type":     "private",
        "logo":     "🏦",
        "rated":    "AA-",
        "rates": {
            1: {"general": 7.75, "senior": 8.25},
            3: {"general": 8.00, "senior": 8.50},
            5: {"general": 8.00, "senior": 8.50},
        },
        "tax_saving_rate": {"general": 7.50, "senior": 8.00},
    },
    {
        "bank":     "AU Small Finance Bank",
        "short":    "AU SFB",
        "type":     "small_finance",
        "logo":     "🏦",
        "rated":    "AA",
        "rates": {
            1: {"general": 8.00, "senior": 8.50},
            3: {"general": 8.00, "senior": 8.50},
            5: {"general": 7.75, "senior": 8.25},
        },
        "tax_saving_rate": {"general": 7.75, "senior": 8.25},
    },
    {
        "bank":     "Bajaj Finance",
        "short":    "BAJAJ",
        "type":     "nbfc",
        "logo":     "🏢",
        "rated":    "AAA",
        "rates": {
            1: {"general": 8.05, "senior": 8.30},
            3: {"general": 8.05, "senior": 8.30},
            5: {"general": 8.05, "senior": 8.30},
        },
        "tax_saving_rate": None,  # NBFCs don't offer 80C tax-saving FDs
    },
    {
        "bank":     "Shriram Finance",
        "short":    "SHRIRAM",
        "type":     "nbfc",
        "logo":     "🏢",
        "rated":    "AA+",
        "rates": {
            1: {"general": 8.35, "senior": 8.75},
            3: {"general": 8.35, "senior": 8.75},
            5: {"general": 8.35, "senior": 8.75},
        },
        "tax_saving_rate": None,
    },
    {
        "bank":     "Mahindra Finance",
        "short":    "MMFSL",
        "type":     "nbfc",
        "logo":     "🏢",
        "rated":    "AA+",
        "rates": {
            1: {"general": 8.10, "senior": 8.35},
            3: {"general": 8.10, "senior": 8.35},
            5: {"general": 8.05, "senior": 8.30},
        },
        "tax_saving_rate": None,
    },
]


# ── Helper functions ──────────────────────────────────────────────────────────

def _maturity(principal: float, rate: float, years: int) -> float:
    """Compound interest: P × (1 + r/100)^n"""
    return round(principal * ((1 + rate / 100) ** years))


def _closest_tenure(tenure_years: int) -> int:
    """Snap to available tenures: 1, 3, 5."""
    if tenure_years <= 1:
        return 1
    if tenure_years <= 3:
        return 3
    return 5


def get_all_rates() -> list:
    """Return catalogue with all tenures — used by the live rates table."""
    result = []
    for b in FD_CATALOGUE:
        entry = {
            "bank":  b["bank"],
            "short": b["short"],
            "type":  b["type"],
            "logo":  b["logo"],
            "rated": b["rated"],
            "1y_general": b["rates"][1]["general"],
            "1y_senior":  b["rates"][1]["senior"],
            "3y_general": b["rates"][3]["general"],
            "3y_senior":  b["rates"][3]["senior"],
            "5y_general": b["rates"][5]["general"],
            "5y_senior":  b["rates"][5]["senior"],
            "tax_saving": b["tax_saving_rate"] is not None,
        }
        result.append(entry)
    # Sort by 1-year general rate descending
    result.sort(key=lambda x: x["1y_general"], reverse=True)
    return result


def recommend_fds(age: int, amount: float, tenure_years: int) -> dict:
    """
    Return top-5 FD recommendations.
    Logic:
      - is_senior   = age ≥ 60
      - is_tax_save = amount ≤ 1,50,000 (Section 80C, 5-year lock-in only)
      - Snap tenure to 1/3/5 years
      - Rate key = senior if is_senior else general
    """
    is_senior   = age >= 60
    is_tax_save = amount <= 150_000
    rate_key    = "senior" if is_senior else "general"
    snap_tenure = _closest_tenure(tenure_years)

    # Force 5-year tenure for tax-saving
    effective_tenure = 5 if is_tax_save else snap_tenure

    recs = []
    for b in FD_CATALOGUE:
        if is_tax_save and b["tax_saving_rate"] is None:
            continue  # NBFCs can't offer 80C FDs

        if is_tax_save:
            rate = b["tax_saving_rate"][rate_key]
        else:
            rate = b["rates"][effective_tenure][rate_key]

        maturity = _maturity(amount, rate, effective_tenure)
        interest_earned = maturity - amount

        recs.append({
            "bank":            b["bank"],
            "short":           b["short"],
            "type":            b["type"],
            "logo":            b["logo"],
            "rated":           b["rated"],
            "rate":            rate,
            "tenure_years":    effective_tenure,
            "principal":       round(amount),
            "maturity_amount": maturity,
            "interest_earned": round(interest_earned),
            "is_tax_saving":   is_tax_save,
            "is_senior_rate":  is_senior,
        })

    recs.sort(key=lambda x: x["maturity_amount"], reverse=True)
    return {
        "top5":          recs[:5],
        "is_senior":     is_senior,
        "is_tax_saving": is_tax_save,
        "tenure_years":  effective_tenure,
        "amount":        round(amount),
        "age":           age,
    }


async def get_ai_explanation(rec_data: dict) -> str:
    """Generate a personalised Groq explanation for the top FD recommendation."""
    top = rec_data["top5"][0] if rec_data["top5"] else None
    if not top:
        return ""

    profile = (
        f"Age: {rec_data['age']} ({'Senior Citizen' if rec_data['is_senior'] else 'General'})\n"
        f"Investment Amount: ₹{rec_data['amount']:,}\n"
        f"Tenure: {rec_data['tenure_years']} year(s)\n"
        f"Tax-Saving FD (Section 80C): {'Yes' if rec_data['is_tax_saving'] else 'No'}\n\n"
        f"Top Recommendation:\n"
        f"  Bank: {top['bank']} ({top['type'].upper()}, Rated {top['rated']})\n"
        f"  Rate: {top['rate']}% p.a.\n"
        f"  Maturity Amount: ₹{top['maturity_amount']:,}\n"
        f"  Interest Earned: ₹{top['interest_earned']:,}\n\n"
        f"Other options shown: " + ", ".join(
            f"{r['bank']} @ {r['rate']}%" for r in rec_data["top5"][1:]
        )
    )

    prompt = f"""You are an expert Indian personal finance advisor. A user wants to invest in a Fixed Deposit.

{profile}

Write a short, helpful analysis (150-200 words) covering:
1. Why this FD is the best choice for their profile
2. Safety (DICGC insurance covers ₹5 lakh per bank — mention if NBFC)
3. One practical tip (e.g., laddering FDs, auto-renewal, TDS above ₹40k)
4. Tax implication if relevant (TDS, 80C benefit)

Use ₹ for amounts. Be encouraging and specific. No markdown headers."""

    def _call():
        llm = ChatGroq(api_key=GROQ_API_KEY, model=GROQ_MODEL_MAIN, temperature=0.4, max_tokens=300)
        return llm.invoke([
            SystemMessage("You are a helpful Indian personal finance advisor."),
            HumanMessage(prompt),
        ]).content.strip()

    loop = asyncio.get_event_loop()
    with ThreadPoolExecutor() as pool:
        return await loop.run_in_executor(pool, _call)
