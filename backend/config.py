"""
config.py — Single source of truth for all env vars and constants.
Import from here everywhere — never call os.getenv() in routers or services.
"""

import os
from dotenv import load_dotenv

load_dotenv()

# ── Groq ──────────────────────────────────────────────────────────────────────
GROQ_API_KEY    = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL_MAIN = os.getenv("GROQ_MODEL_MAIN", "llama-3.3-70b-versatile")
GROQ_MODEL_FAST = os.getenv("GROQ_MODEL_FAST", "llama-3.1-8b-instant")

# ── HuggingFace / SerpAPI ─────────────────────────────────────────────────────
HF_API_KEY   = os.getenv("HF_API_KEY", "")
SERP_API_KEY = os.getenv("SERP_API_KEY", "")

# ── MongoDB ───────────────────────────────────────────────────────────────────
MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
MONGODB_DB  = os.getenv("MONGODB_DB", "financeai")

# ── JWT ───────────────────────────────────────────────────────────────────────
JWT_SECRET       = os.getenv("JWT_SECRET", "changeme_secret")
JWT_ALGO         = "HS256"
JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "8"))

# ── Meeting / AI Coach ────────────────────────────────────────────────────────
MEETING_KEEP_RECENT   = 8     # messages kept verbatim per LLM call (4 exchanges)
MEETING_SUMMARY_EVERY = 10    # trigger compression after every N non-system messages
MEETING_MAX_TOKENS    = 400   # LLM response budget per turn
MEETING_DOC_MAX_CHARS = 3000  # max chars of uploaded stock analysis to inject
