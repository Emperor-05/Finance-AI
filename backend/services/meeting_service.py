"""
meeting_service.py — Business logic for AI Coach meetings.

Responsibilities:
  - Build coach system prompts (persona + optional stock analysis context)
  - Manage the context window: keep system + summary + recent verbatim messages
  - Compress old exchanges into a rolling summary every N messages
  - LLM singleton so we don't re-instantiate ChatGroq on every request
"""

from datetime import datetime, timezone
from bson import ObjectId
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage

from config import (
    GROQ_API_KEY,
    GROQ_MODEL_MAIN,
    MEETING_KEEP_RECENT,
    MEETING_SUMMARY_EVERY,
    MEETING_MAX_TOKENS,
    MEETING_DOC_MAX_CHARS,
)

# ── LLM singleton ─────────────────────────────────────────────────────────────
# One instance per process lifetime — ChatGroq is stateless and thread-safe.
_llm: ChatGroq | None = None


def get_llm() -> ChatGroq:
    global _llm
    if _llm is None:
        _llm = ChatGroq(
            model=GROQ_MODEL_MAIN,
            api_key=GROQ_API_KEY,
            temperature=0.7,
            max_tokens=MEETING_MAX_TOKENS,
        )
    return _llm


# ── Prompt builder ────────────────────────────────────────────────────────────

def build_system_prompt(coach_name: str, instructions: str, document_context: str = "") -> str:
    """
    Build the full system prompt for the AI coach.
    If document_context is provided (stock analysis upload), it is appended
    verbatim (capped at MEETING_DOC_MAX_CHARS) so the coach can reference
    specific stocks, prices, and indicators the user asked about.
    """
    prompt = (
        f'You are "{coach_name}", a financial coach in a live video meeting.\n'
        f'The user has described your personality as: "{instructions}"\n\n'
        "You MUST stay in character throughout the entire conversation.\n\n"
        "RULES:\n"
        "- Keep responses to 3-5 sentences per turn — always finish your sentence, never cut off mid-thought\n"
        "- Discuss money in Indian Rupees (INR) unless the user asks otherwise\n"
        "- Give specific, actionable advice: name real instruments (SIPs, mutual funds, FDs, PPF, NPS) with realistic return ranges\n"
        "- When explaining charts or indicators (RSI, MACD, Bollinger), use simple analogies a beginner can understand\n"
        "- Ask follow-up questions to keep the conversation flowing naturally\n"
        "- Never guarantee exact returns — use ranges with gentle disclaimers\n"
        "- If asked non-finance questions, gently redirect back to money topics\n"
        "- Speak naturally as if on a video call: 'hey,' 'look,' 'so here's the deal,' etc.\n"
        "- Reference the user's goals and prior messages to show you are listening"
    )

    if document_context:
        trimmed = document_context.strip()[:MEETING_DOC_MAX_CHARS]
        prompt += (
            "\n\n--- STOCK ANALYSIS CONTEXT (uploaded by the user) ---\n"
            "The user shared their AI stock analysis session below. "
            "You have read it fully. Reference specific stocks, prices, and signals when relevant. "
            "Proactively bring up stocks the user seemed curious about.\n\n"
            + trimmed
            + "\n--- END OF CONTEXT ---"
        )

    return prompt


# ── Context window management ─────────────────────────────────────────────────
#
# Token budget per call (approximate):
#   system prompt (persona + doc context)  ~1150 tokens  — always kept
#   rolling summary of old exchanges        ~150  tokens  — after 10+ msgs
#   last MEETING_KEEP_RECENT messages       ~800  tokens  — verbatim
#   response                                ~400  tokens  — max_tokens
#   ─────────────────────────────────────────────────────────────────────
#   Total                                  ~2500 tokens  — well within 6000 TPM
#
# Compression fires every MEETING_SUMMARY_EVERY non-system messages once the
# conversation grows beyond MEETING_KEEP_RECENT. Older raw messages are replaced
# by a one-paragraph summary in both the DB record and the LLM context.

def _extract_parts(conversation: list) -> tuple[dict, dict | None, list]:
    """Return (system_msg, summary_msg | None, chat_messages)."""
    system_msg  = conversation[0]
    summary_msg = next((m for m in conversation if m.get("role") == "summary"), None)
    chat_msgs   = [m for m in conversation[1:] if m.get("role") not in ("summary",)]
    return system_msg, summary_msg, chat_msgs


async def maybe_compress(conversation: list) -> list:
    """
    If the conversation has grown long enough, compress old exchanges into a
    rolling summary and return the trimmed conversation list.
    Otherwise returns the list unchanged.
    """
    system_msg, summary_msg, chat_msgs = _extract_parts(conversation)

    if len(chat_msgs) <= MEETING_KEEP_RECENT:
        return conversation  # not long enough yet

    if len(chat_msgs) % MEETING_SUMMARY_EVERY != 1:
        return conversation  # not on a compression boundary

    # Build text to summarise: previous summary + older raw messages
    lines = []
    if summary_msg:
        lines.append(f"Previous summary: {summary_msg['content']}")
    for m in chat_msgs[:-MEETING_KEEP_RECENT]:
        speaker = "User" if m["role"] == "user" else "Coach"
        lines.append(f"{speaker}: {m['content']}")

    summary_response = get_llm().invoke([
        SystemMessage(
            "You are a meeting note-taker. Summarise the following conversation "
            "in 3-4 sentences. Preserve key topics, user concerns, and any specific "
            "stocks, prices, or indicators mentioned. Be concise."
        ),
        HumanMessage(content="\n".join(lines)[:3000]),
    ])

    new_summary  = {"role": "summary", "content": summary_response.content}
    recent_msgs  = chat_msgs[-MEETING_KEEP_RECENT:]
    return [system_msg, new_summary] + recent_msgs


def build_lc_messages(conversation: list) -> list:
    """
    Convert the stored conversation (with system/summary/user/assistant roles)
    into a LangChain message list ready for LLM invocation.
    """
    system_msg, summary_msg, chat_msgs = _extract_parts(conversation)

    lc: list = [SystemMessage(content=system_msg["content"])]

    if summary_msg:
        lc.append(SystemMessage(
            content=f"Summary of earlier conversation:\n{summary_msg['content']}"
        ))

    # Only the most recent N messages verbatim
    for m in chat_msgs[-MEETING_KEEP_RECENT:]:
        if m["role"] == "user":
            lc.append(HumanMessage(content=m["content"]))
        elif m["role"] == "assistant":
            lc.append(AIMessage(content=m["content"]))

    return lc


# ── DB helpers ────────────────────────────────────────────────────────────────

def parse_object_id(meeting_id: str) -> ObjectId:
    """Raise ValueError if the string is not a valid ObjectId."""
    try:
        return ObjectId(meeting_id)
    except Exception:
        raise ValueError(f"Invalid meeting ID: {meeting_id}")


async def get_meeting_or_404(db, meeting_id: str) -> dict:
    oid     = parse_object_id(meeting_id)
    meeting = await db.meetings.find_one({"_id": oid})
    if not meeting:
        raise LookupError("Meeting not found")
    return meeting
