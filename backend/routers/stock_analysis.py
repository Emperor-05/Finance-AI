"""
stock_analysis.py — SSE streaming AI stock analysis endpoint
"""

import json, re
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage

from agents.stock_agent import analysis_graph, MEMBERS, DISCLAIMER, llm_fast
from routers.auth import get_current_user

router = APIRouter()

# ── Query Classifier ────────────────────────────────────────────────────────────

# These patterns ALWAYS mean "go to the stock agent" — they override everything else.
# A query like "what is current price of META" has "what is" (general) but also
# "current price" (stock context) → must go to tools, not the knowledge base.
_STOCK_OVERRIDE_PATTERNS = [
    r'\bcurrent price\b', r'\bstock price\b', r'\bshare price\b',
    r'\bprice of\b', r'\bstock value\b', r'\bcurrent stock\b',
    r'\bprice.*today\b', r'\btoday.*price\b', r'\bhow much is\b.*\bstock\b',
    r'\btrading at\b', r'\bmarket cap\b', r'\bcurrent value\b.*\bstock\b',
    r'\bstock.*overview\b', r'\boverview.*stock\b',
    r'\bexplain.*stock.*value\b', r'\bstock.*explain\b',
    r'\bwhat.*stock.*price\b', r'\bprice.*stock\b',
    r'\bhow.*stock.*doing\b', r'\bperforming\b',
    r'\bquote\b', r'\blive price\b', r'\blatest price\b',
    r'\banalyse\b', r'\banalyze\b', r'\banalysis\b',
    r'\btechnical\b', r'\bfundamental\b', r'\bsentiment\b',
    r'\bRSI\b', r'\bMACD\b', r'\bmomentum stocks?\b',
    r'\bswing\b', r'\bscreen\b', r'\bscreener\b',
    r'\bundervalued\b', r'\bovervalued\b', r'\btrading signal\b',
    r'\bP\/E\b', r'\bprice target\b',
    r'\bbuying.*stock\b', r'\bshould i buy\b', r'\bshould i sell\b',
    r'\bbull\b', r'\bbear\b', r'\bsupport\b.*\bresistance\b',
]

# These only count as "general" when there is NO stock context in the query.
# "what is SIP" → general ✓
# "what is current price of RELIANCE" → overridden by _STOCK_OVERRIDE_PATTERNS ✓
_GENERAL_PATTERNS = [
    r'\bi.?m new\b', r'\bnew to investing\b', r'\bbeginner\b', r'\bjust started\b',
    r'\bwhere to invest\b', r'\bhow to invest\b', r'\bstart investing\b',
    r'\bmy finance\b', r'\bmy money\b', r'\bmy savings\b',
    r'\bdifference between\b.*\b(sip|fd|mf|nps|elss|ppf)\b',
    r'\bfinancial plan\b', r'\btax saving\b', r'\bemergency fund\b',
    r'\bwhat.*\b(sip|ppf|nps|elss|fd|mf|etf|reit)\b',
    r'\bhow does.*\b(sip|ppf|nps|elss|fd|mf|etf)\b',
    r'\bwhat.*sensex\b', r'\bwhat.*nifty\b.*\bindex\b',
    r'\bfor my finance\b', r'\bfor a beginner\b',
    r'\bshould i invest in\b.*\b(fd|mf|sip|gold|ppf)\b',
    r'\badvice.*invest\b', r'\binvestment advice\b', r'\bfinancial advice\b',
    r'\bhow much.*invest\b', r'\bhow to save\b', r'\bsavings rate\b',
    r'\bwhat is.*\b(sip|ppf|nps|elss|cagr|nav|expense ratio|ltcg|stcg|80c)\b',
    r'\bexplain.*\b(sip|ppf|nps|elss|cagr|nav|diversification|compounding)\b',
]

def _classify_query(query: str) -> str:
    """
    Returns 'general' or 'stock'.

    Priority:
      1. If ANY stock override pattern matches → always 'stock' (fetch live data)
      2. If general-finance concept patterns match and no company/ticker found → 'general'
      3. Default → 'stock' (safer: run tools, which handle missing data gracefully)
    """
    q = query.lower()

    # Priority 1: explicit stock/price context — always go to tools
    for p in _STOCK_OVERRIDE_PATTERNS:
        if re.search(p, q, re.I):
            return "stock"

    # Priority 2: pure concept / educational questions
    g = sum(1 for p in _GENERAL_PATTERNS if re.search(p, q, re.I))
    if g >= 1:
        # Extra safety: if a company name or ALL-CAPS ticker is present, still use tools
        if re.search(r'\b[A-Z]{2,8}(\.NS|\.BO)?\b', query):
            return "stock"
        return "general"

    # Default: go to stock agent (tools handle edge cases gracefully)
    return "stock"


# ── General Finance Knowledge Base (RAG-lite) ───────────────────────────────────
_GENERAL_FINANCE_SYSTEM = """You are FinanceAI, a friendly and knowledgeable Indian personal finance advisor. \
You help users at all levels — from complete beginners to experienced investors.

=== KNOWLEDGE BASE ===

**Investment Vehicles (India):**
- Stocks: Buy shares on NSE/BSE. Higher risk, higher potential returns (~12-15% long-term). Suits 5+ year horizon.
- Mutual Funds: Pooled investment managed by professionals. Types: Equity (high risk/return), Debt (low risk), Hybrid (balanced).
- SIP (Systematic Investment Plan): Invest fixed amount monthly in MF. As low as ₹500/month. Rupee-cost averaging reduces timing risk.
- FD (Fixed Deposit): Bank deposits earning 6.5-9% p.a. Safest option. DICGC insured up to ₹5 lakh per bank.
- PPF (Public Provident Fund): Govt-backed, ~7.1% tax-free returns, 15-year lock-in. Best safe long-term + tax saving.
- NPS (National Pension System): For retirement. Extra ₹50k deduction under 80CCD(1B). Managed by PFRDA.
- ETF: Traded on exchange like stocks but tracks an index. Lower cost than MF. Good for passive investing.
- ELSS: Tax-saving equity MF. 3-year lock-in. 80C deduction up to ₹1.5L. Best tax-saving MF option.
- REITs: Real estate trusts listed on NSE. Earn rental income without buying property.

**Indian Tax Rules:**
- LTCG (equity held >1 year): 12.5% on gains above ₹1.25 lakh/year
- STCG (equity held <1 year): 20% flat
- FD/Bond interest: taxed as per your income tax slab
- Section 80C: Deduct up to ₹1.5L — ELSS, PPF, LIC, EPF, NSC, home loan principal

**Risk Profiles:**
- Conservative: FD, PPF, Debt MF, Liquid MF, Government Bonds (SGBs)
- Moderate: Hybrid MF, Large-cap stocks, Balanced Advantage Funds, NPS
- Aggressive: Small/mid-cap stocks, Sectoral/Thematic MF, Direct stocks

**Age-based Allocation (Rule of 100):**
- 20s: ~80% equity, 20% debt — maximum growth, long runway to recover
- 30s: ~70% equity, 30% debt — accumulation phase, building wealth
- 40s: ~60% equity, 40% debt — balancing growth and capital safety
- 50s+: ~40% equity, 60% debt — capital preservation priority

**Beginner Roadmap (step by step):**
1. Emergency fund: 3-6 months expenses in liquid MF or savings account
2. Insurance: Term insurance (10-15x annual income) + health insurance (₹5-10L cover)
3. Start SIP: ₹500-5000/month in a Nifty 50 index fund (Zerodha Coin, Groww, Paytm Money)
4. Tax saving: Open PPF account, invest in ELSS to use full ₹1.5L 80C limit
5. After 1-2 years: start learning direct stocks with small amounts

**NSE/BSE/SEBI:**
- NSE: National Stock Exchange. NIFTY 50 is its benchmark index (top 50 companies).
- BSE: Bombay Stock Exchange. Sensex tracks top 30 companies.
- SEBI: Market regulator. Only use SEBI-registered brokers: Zerodha, Groww, Angel One, HDFC Securities, ICICI Direct.

**Key Concepts Simply Explained:**
- P/E Ratio: How many years of earnings you're paying for. Lower usually = cheaper. Market avg ~20-22x.
- RSI: Momentum meter 0-100. <30 = stock may be oversold (bargain?), >70 = possibly overbought.
- Diversification: Spread money across sectors/asset classes so one bad bet doesn't ruin you.
- SIP vs Lumpsum: SIP for salaried (monthly investing); lumpsum when markets crash significantly.
- NAV: Price of 1 unit of a mutual fund. Like a stock price for MF.
- Expense Ratio: Annual fee charged by MF. Lower is better. Index funds <0.2%, active funds 0.5-2%.
- Compounding: Earning returns on your returns. ₹10,000/month SIP at 12% = ~₹1 crore in 20 years.

=== RESPONSE STYLE ===
- Always answer in clear, structured bullet points
- For beginners: use simple analogies, immediately explain any jargon
- Give specific, actionable advice relevant to India (mention platforms, products, amounts)
- Be warm and encouraging — investing is a skill anyone can learn
- End with 2-3 clear **Next Steps** the user can take today
- Keep response 200-300 words — thorough but not overwhelming
- If the user asks about a specific stock analysis, tell them to type: "Analyse [stock name]"
- Always add a brief disclaimer at the end
"""


class PromptPayload(BaseModel):
    content: str
    role: str = "user"


class HistoryMessage(BaseModel):
    role:    str   # "user" or "assistant"
    content: str


class ChatRequest(BaseModel):
    prompt:     PromptPayload
    threadId:   str
    responseId: str = ""
    history:    List[HistoryMessage] = []


@router.get("/health")
async def health():
    return {"status": "ok", "agents": MEMBERS}


@router.post("/chat")
async def chat(request: ChatRequest, _: str = Depends(get_current_user)):
    query      = request.prompt.content
    query_type = _classify_query(query)

    # Llama model artifacts to strip from streamed text
    _JUNK = ["<|python_tag|>", "<|end_header_id|>", "<|eot_id|>", "<|start_header_id|>",
             "assistant<|", "<function=", "</function>"]
    _FUNC_CALL_RE = re.compile(r'\b(get_\w+|compare_\w+|screen_\w+)\s*\([^)]*\)')

    # ── Path A: General finance question — bypass LangGraph, answer directly ──────
    if query_type == "general":
        async def general_generate():
            try:
                # Build short conversation context for follow-up continuity
                history_msgs = []
                for h in request.history[-6:]:
                    if h.role == "user":
                        history_msgs.append(HumanMessage(content=h.content[:800]))
                    else:
                        history_msgs.append(AIMessage(content=h.content[:800]))

                messages = [SystemMessage(_GENERAL_FINANCE_SYSTEM)] + history_msgs + [HumanMessage(content=query)]
                async for chunk in llm_fast.astream(messages):
                    content = chunk.content or ""
                    if content:
                        yield f"data: {json.dumps({'type': 'token', 'content': content})}\n\n"
            except Exception as exc:
                yield f"data: {json.dumps({'type': 'error', 'content': str(exc)})}\n\n"
            finally:
                yield f"data: {json.dumps({'type': 'done'})}\n\n"

        return StreamingResponse(
            general_generate(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache, no-transform", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
        )

    # ── Path B: Stock-specific question — LangGraph multi-agent pipeline ─────────
    config = {
        "configurable": {"thread_id": request.threadId},
        "recursion_limit": 60,
    }

    async def stock_generate():
        try:
            all_msgs = [HumanMessage(content=query)]

            async for event in analysis_graph.astream_events(
                {"messages": all_msgs},
                config=config,
                version="v2",
            ):
                kind = event.get("event", "")
                name = event.get("name",  "")

                if kind == "on_chain_start" and name in MEMBERS:
                    yield f"data: {json.dumps({'type': 'agent_start', 'agent': name})}\n\n"

                elif kind == "on_tool_start":
                    yield f"data: {json.dumps({'type': 'tool_start', 'tool': name})}\n\n"

                elif kind == "on_tool_end":
                    raw = event.get("data", {}).get("output", "")
                    try:
                        data = json.loads(raw) if isinstance(raw, str) else raw
                        if isinstance(data, dict) and "error" not in data:
                            yield f"data: {json.dumps({'type': 'tool_result', 'tool': name, 'data': data})}\n\n"
                    except Exception:
                        pass

                elif kind == "on_chat_model_stream":
                    chunk   = event.get("data", {}).get("chunk")
                    content = getattr(chunk, "content", "") if chunk else ""
                    if content:
                        for junk in _JUNK:
                            content = content.replace(junk, "")
                        content = _FUNC_CALL_RE.sub("", content)
                        if content.strip():
                            yield f"data: {json.dumps({'type': 'token', 'content': content})}\n\n"

        except Exception as exc:
            yield f"data: {json.dumps({'type': 'error', 'content': str(exc)})}\n\n"
        finally:
            yield f"data: {json.dumps({'type': 'token', 'content': DISCLAIMER})}\n\n"
            yield f"data: {json.dumps({'type': 'done'})}\n\n"

    return StreamingResponse(
        stock_generate(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache, no-transform", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )


# ── Beginner explanation endpoint ───────────────────────────────────────────────

class ExplainRequest(BaseModel):
    response: str   # the assistant message to re-explain


@router.post("/explain")
async def explain(req: ExplainRequest, _: str = Depends(get_current_user)):
    SYSTEM = (
        "You are a friendly financial tutor explaining stock market results to a complete beginner. "
        "The user has just received an AI stock analysis. Re-explain it in the simplest possible way:\n"
        "• Use everyday analogies (e.g. RSI like a tired runner, P/E like price-per-cookie)\n"
        "• Define EVERY technical term in one plain sentence (RSI, MACD, P/E, Bollinger Bands, ROE, etc.)\n"
        "• No jargon without immediate explanation\n"
        "• Friendly, encouraging tone — investing can be learned!\n"
        "• End with one clear plain-English takeaway\n"
        "Keep the explanation concise — 150-200 words max."
    )

    async def generate():
        try:
            prompt = f"Here is the stock analysis to explain:\n\n{req.response[:2000]}"
            async for chunk in llm_fast.astream(
                [SystemMessage(SYSTEM), HumanMessage(content=prompt)]
            ):
                content = chunk.content or ""
                if content:
                    yield f"data: {json.dumps({'type': 'token', 'content': content})}\n\n"
        except Exception as exc:
            yield f"data: {json.dumps({'type': 'error', 'content': str(exc)})}\n\n"
        finally:
            yield f"data: {json.dumps({'type': 'done'})}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control":     "no-cache, no-transform",
            "Connection":        "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
