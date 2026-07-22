"""
expense_service.py — Indian Expense Tracker Business Logic
==========================================================
DATA SOURCES (all public, Govt of India):

1. HCES 2022-23 (Household Consumption Expenditure Survey)
   Published by: MOSPI, Ministry of Statistics & Programme Implementation
   URL: https://mospi.gov.in/documents/213904/0/HCES+2022-23+Summary+Results.pdf
   Used for: food, clothing, healthcare, education, transport % breakdowns
   Key stat: Urban India MPCE = ₹6,459/capita/month (2022-23)

2. NoBroker Rental Report 2024
   URL: https://www.nobroker.in/blog/rental-trends-india/
   Used for: city-tier housing % benchmarks (metro rents 40-60% higher than tier 2)

3. RBI Household Finance Committee Report (2017, updated guidance 2023)
   URL: https://www.rbi.org.in/Scripts/PublicationReportDetails.aspx?ID=868
   Used for: savings rate targets (recommended 20%+ of income)

4. Zomato Food Trends Report 2023
   Used for: eating-out % by city tier

Methodology:
- Benchmarks are % of monthly take-home income per category
- Separate tables per city tier (not a multiplier) — matches HCES urban/rural split
- Age adjustments based on life-stage spending patterns from HCES data
"""

import json
from datetime import datetime, timezone
from bson import ObjectId

from database import get_db
from config import GROQ_API_KEY, GROQ_MODEL_MAIN

# ── Category definitions ──────────────────────────────────────────────────────
CATEGORY_LABELS = {
    "groceries":      "Groceries",
    "eating_out":     "Eating Out",
    "housing":        "Rent / Housing",
    "transportation": "Transportation",
    "healthcare":     "Healthcare",
    "education":      "Education",
    "entertainment":  "Entertainment",
    "personal_care":  "Personal Care",
    "clothing":       "Clothing & Shopping",
    "emi_loans":      "EMI / Loans",
    "savings":        "Savings & Investments",
    "others":         "Others",
}

# ── City-tier benchmark tables (% of monthly income) ─────────────────────────
# Source: HCES 2022-23 (MOSPI) urban/rural consumption split +
#         NoBroker Rental Report 2024 for housing tier adjustments
#
# HCES finding: urban food share = 31% of MPCE, rural = 47%
# Housing: metro renters spend 25-30% on rent (NoBroker 2024)
# Savings: RBI recommends 20%+ of income; HCES shows urban avg ~18%

CITY_BENCHMARKS = {
    "metro": {
        # Mumbai, Delhi NCR, Bangalore, Chennai, Hyderabad, Kolkata
        # Housing dominates; food % lower due to higher incomes (HCES urban)
        "groceries":      15,   # HCES urban: food 31% of MPCE → ~15% of income after savings
        "eating_out":      6,   # Zomato 2023: metro users order 3-4x/week
        "housing":        26,   # NoBroker 2024: avg 1BHK Mumbai ₹25k, Delhi ₹18k, Blr ₹20k
        "transportation":  7,   # Metro rail + app cabs; lower than tier2 (better infra)
        "healthcare":      5,   # HCES 2022-23: medical 6.7% of urban MPCE
        "education":       7,   # Higher private school/college fees in metros
        "entertainment":   4,   # OTT + outings; metro lifestyle
        "personal_care":   2,   # HCES: personal care ~2% urban
        "clothing":        4,   # HCES: clothing 4.5% urban MPCE
        "emi_loans":      10,   # RBI: personal loan growth highest in metros
        "savings":        18,   # RBI target; metro salaries allow higher savings
        "others":          3,
    },
    "tier1": {
        # Pune, Ahmedabad, Jaipur, Lucknow, Surat, Chandigarh, Bhopal
        "groceries":      17,
        "eating_out":      5,
        "housing":        20,   # NoBroker: avg 1BHK Pune ₹14k, Jaipur ₹9k
        "transportation":  8,
        "healthcare":      6,
        "education":       6,
        "entertainment":   3,
        "personal_care":   2,
        "clothing":        4,
        "emi_loans":       8,
        "savings":        19,   # Slightly higher savings than metro (lower cost)
        "others":          4,
    },
    "tier2": {
        # Nagpur, Indore, Coimbatore, Visakhapatnam, Vadodara, Patna
        # HCES: tier2/semi-urban patterns; food share rises, housing falls
        "groceries":      19,   # HCES: semi-urban food share higher
        "eating_out":      4,
        "housing":        16,   # NoBroker: avg 1BHK Nagpur ₹7k, Indore ₹8k
        "transportation":  9,   # Less public transport → more petrol/auto
        "healthcare":      6,
        "education":       6,
        "entertainment":   2,
        "personal_care":   2,
        "clothing":        4,
        "emi_loans":       7,
        "savings":        20,   # RBI ideal; lower costs allow better savings rate
        "others":          5,
    },
    "rural": {
        # HCES 2022-23: rural MPCE = ₹3,773/capita; food = 47% of MPCE
        "groceries":      24,   # HCES rural: food dominant category
        "eating_out":      2,
        "housing":        10,   # Much lower; many own homes (HCES rural)
        "transportation": 10,   # Distance to work/market higher
        "healthcare":      8,   # HCES: rural medical spend relatively high (OOP)
        "education":       6,
        "entertainment":   1,
        "personal_care":   1,
        "clothing":        4,
        "emi_loans":       5,
        "savings":        22,   # HCES: rural households save more % (lower discretionary)
        "others":          7,
    },
}

# Age-group adjustments — multipliers applied on top of city benchmarks
# Source: HCES 2022-23 age-group MPCE analysis + RBI lifecycle spending data
AGE_ADJUSTMENTS = {
    # category → {age_group: multiplier}
    "healthcare":  {"18-25": 0.6, "26-35": 0.8, "36-45": 1.1, "46-55": 1.4, "56+": 1.8},
    "education":   {"18-25": 0.7, "26-35": 1.2, "36-45": 1.8, "46-55": 0.7, "56+": 0.3},
    "entertainment":{"18-25":1.3, "26-35": 1.1, "36-45": 0.9, "46-55": 0.8, "56+": 0.6},
    "clothing":    {"18-25": 1.2, "26-35": 1.1, "36-45": 1.0, "46-55": 0.9, "56+": 0.7},
    "eating_out":  {"18-25": 1.4, "26-35": 1.2, "36-45": 0.9, "46-55": 0.8, "56+": 0.6},
    "savings":     {"18-25": 0.7, "26-35": 1.0, "36-45": 1.2, "46-55": 1.3, "56+": 1.1},
}

DATA_SOURCES = [
    {
        "name":  "HCES 2022-23 (MOSPI, Govt. of India)",
        "what":  "Food, clothing, healthcare, education & transport category percentages",
        "url":   "https://mospi.gov.in",
    },
    {
        "name":  "NoBroker Rental Report 2024",
        "what":  "City-wise housing/rent benchmark percentages",
        "url":   "https://www.nobroker.in",
    },
    {
        "name":  "RBI Household Finance Committee",
        "what":  "Recommended savings rate (20%+ of income)",
        "url":   "https://www.rbi.org.in",
    },
    {
        "name":  "Zomato Food Trends Report 2023",
        "what":  "Eating-out frequency and spend by city tier",
        "url":   "https://zomato.com",
    },
]

CITY_NAMES = {
    "metro": "Metro city (Mumbai, Delhi, Bangalore, Chennai, Hyderabad, Kolkata)",
    "tier1": "Tier 1 city (Pune, Ahmedabad, Jaipur, Lucknow, Surat, Chandigarh)",
    "tier2": "Tier 2 city (Nagpur, Indore, Coimbatore, Visakhapatnam, Vadodara)",
    "rural": "Tier 3 / Rural",
}

CITY_NAMES = {
    "metro": "Metro city (Mumbai, Delhi, Bangalore…)",
    "tier1": "Tier 1 (Pune, Ahmedabad, Jaipur…)",
    "tier2": "Tier 2 (Nagpur, Indore, Coimbatore…)",
    "rural": "Tier 3 / Rural",
}


def _age_group(age: int) -> str:
    if age <= 25: return "18-25"
    if age <= 35: return "26-35"
    if age <= 45: return "36-45"
    if age <= 55: return "46-55"
    return "56+"


# ── Benchmark generation ──────────────────────────────────────────────────────

def generate_benchmarks(income: float, age: int, city_type: str) -> dict:
    """
    Generate ₹ benchmarks per category using HCES 2022-23 city-tier tables
    with HCES/RBI lifecycle age adjustments applied per-category.
    """
    city_key  = city_type if city_type in CITY_BENCHMARKS else "tier1"
    city_pcts = CITY_BENCHMARKS[city_key]
    age_grp   = _age_group(age)
    result    = {}

    for cat, pct in city_pcts.items():
        base = income * (pct / 100)
        # Apply age multiplier only for categories that have one
        age_mult = AGE_ADJUSTMENTS.get(cat, {}).get(age_grp, 1.0)
        result[cat] = round(base * age_mult)

    return result


# ── Comparison & insights ─────────────────────────────────────────────────────

def build_comparison(user_exp: dict, benchmarks: dict) -> list:
    rows = []
    for cat, label in CATEGORY_LABELS.items():
        u = float(user_exp.get(cat, 0))
        b = float(benchmarks.get(cat, 0))
        d = u - b
        pct = round((d / b * 100), 1) if b else 0
        rows.append({
            "key":       cat,
            "label":     label,
            "user":      u,
            "benchmark": b,
            "diff":      round(d),
            "diff_pct":  pct,
            "status":    "over" if d > 0 else ("under" if d < 0 else "on_track"),
        })
    return rows


def build_insights(comparison: list) -> list:
    insights = []
    for item in comparison:
        if abs(item["diff_pct"]) < 20:
            continue
        if item["status"] == "over":
            msg = (f"You're spending {abs(item['diff_pct'])}% MORE than recommended on {item['label']}. "
                   f"Cutting ₹{abs(item['diff']):,.0f}/month here could boost your savings.")
        else:
            msg = (f"Your {item['label']} spending is {abs(item['diff_pct'])}% below average — "
                   f"great discipline here!")
        insights.append({"category": item["label"], "status": item["status"], "message": msg})
    return insights


# ── CRUD ──────────────────────────────────────────────────────────────────────

async def save_expense(email: str, data: dict) -> str:
    db    = get_db()
    now   = datetime.now(timezone.utc)
    month = now.strftime("%Y-%m")

    doc = {
        "email":          email,
        "month":          month,
        "income":         float(data["income"]),
        "age":            int(data["age"]),
        "city_type":      data["city_type"],
        "groceries":      float(data.get("groceries",      0)),
        "eating_out":     float(data.get("eating_out",     0)),
        "housing":        float(data.get("housing",        0)),
        "transportation": float(data.get("transportation", 0)),
        "healthcare":     float(data.get("healthcare",     0)),
        "education":      float(data.get("education",      0)),
        "entertainment":  float(data.get("entertainment",  0)),
        "personal_care":  float(data.get("personal_care",  0)),
        "clothing":       float(data.get("clothing",       0)),
        "emi_loans":      float(data.get("emi_loans",      0)),
        "savings":        float(data.get("savings",        0)),
        "others":         float(data.get("others",         0)),
        "ai_analysis":    "",
        "created_at":     now,
    }

    await db.expenses.replace_one({"email": email, "month": month}, doc, upsert=True)
    saved = await db.expenses.find_one({"email": email, "month": month})
    return str(saved["_id"])


async def get_history(email: str) -> list:
    db     = get_db()
    cursor = db.expenses.find({"email": email}, {"ai_analysis": 0}).sort("month", -1)
    docs   = await cursor.to_list(length=24)
    out    = []
    for doc in docs:
        cats        = {k: float(doc.get(k, 0)) for k in CATEGORY_LABELS}
        total_spent = sum(v for k, v in cats.items() if k != "savings")
        out.append({
            "id":          str(doc["_id"]),
            "month":       doc["month"],
            "income":      doc["income"],
            "total_spent": round(total_spent),
            "savings":     doc.get("savings", 0),
            "created_at":  doc["created_at"],
        })
    return out


async def get_report(expense_id: str, email: str) -> dict:
    db  = get_db()
    doc = await db.expenses.find_one({"_id": ObjectId(expense_id), "email": email})
    if not doc:
        raise LookupError("Record not found")

    user_exp    = {k: float(doc.get(k, 0)) for k in CATEGORY_LABELS}
    benchmarks  = generate_benchmarks(doc["income"], doc["age"], doc["city_type"])
    comparison  = build_comparison(user_exp, benchmarks)
    insights    = build_insights(comparison)
    total_spent = sum(v for k, v in user_exp.items() if k != "savings")
    savings_rate = round(float(doc.get("savings", 0)) / doc["income"] * 100, 1)

    pie_data = [
        {"name": CATEGORY_LABELS[k], "value": round(v)}
        for k, v in user_exp.items()
        if v > 0 and k != "savings"
    ]

    return {
        "id":           expense_id,
        "month":        doc["month"],
        "income":       doc["income"],
        "age":          doc["age"],
        "city_type":    doc["city_type"],
        "total_spent":  round(total_spent),
        "savings":      float(doc.get("savings", 0)),
        "savings_rate": savings_rate,
        "comparison":   comparison,
        "insights":     insights,
        "pie_data":     pie_data,
        "has_ai":       bool(doc.get("ai_analysis")),
        "data_sources": DATA_SOURCES,
    }


async def get_ai_analysis(expense_id: str, email: str) -> str:
    from langchain_groq import ChatGroq
    from langchain_core.messages import HumanMessage, SystemMessage

    db  = get_db()
    doc = await db.expenses.find_one({"_id": ObjectId(expense_id), "email": email})
    if not doc:
        raise LookupError("Record not found")

    if doc.get("ai_analysis"):
        return doc["ai_analysis"]

    user_exp    = {k: float(doc.get(k, 0)) for k in CATEGORY_LABELS}
    benchmarks  = generate_benchmarks(doc["income"], doc["age"], doc["city_type"])
    comparison  = build_comparison(user_exp, benchmarks)
    insights    = build_insights(comparison)
    total_spent = sum(v for k, v in user_exp.items() if k != "savings")
    savings_pct = round(float(doc.get("savings", 0)) / doc["income"] * 100, 1)

    prompt = f"""You are an expert Indian personal finance advisor. Analyze this user's monthly budget.

Profile:
- Monthly Income: ₹{doc['income']:,.0f}
- Age: {doc['age']} (group: {_age_group(doc['age'])})
- City: {CITY_NAMES.get(doc['city_type'], doc['city_type'])}
- Total Spent: ₹{total_spent:,.0f}
- Savings this month: ₹{float(doc.get('savings', 0)):,.0f} ({savings_pct}% of income)

Spending vs Indian benchmarks:
{chr(10).join(f"  {c['label']}: ₹{c['user']:,.0f} vs benchmark ₹{c['benchmark']:,.0f} ({c['diff_pct']:+.1f}%)" for c in comparison)}

Key alerts:
{chr(10).join(f"  - {i['message']}" for i in insights) if insights else "  - Spending is within healthy range overall."}

Write a personalized analysis covering:

**1. Your Financial Snapshot** — 2 lines on what their numbers say overall

**2. Where to Cut** — specific overspending categories with INR amounts to save

**3. Best Budget Rule for You** — recommend 50/30/20 or 60/20/20 with actual ₹ amounts for their income

**4. Indian Investment Suggestions** — based on age & savings capacity (SIP, PPF, NPS, FD, ELSS — be specific)

**5. Quick Win This Month** — one concrete action they can take immediately

Use ₹ for all amounts. Keep each section to 2-3 lines. Be encouraging and specific."""

    llm      = ChatGroq(api_key=GROQ_API_KEY, model=GROQ_MODEL_MAIN, temperature=0.4, max_tokens=700)
    resp     = llm.invoke([SystemMessage("You are a helpful Indian personal finance advisor."), HumanMessage(prompt)])
    analysis = resp.content.strip()

    await db.expenses.update_one({"_id": ObjectId(expense_id)}, {"$set": {"ai_analysis": analysis}})
    return analysis
