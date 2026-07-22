# FinanceAI — Complete Project Documentation

> AI-powered personal finance platform for Indian markets. Covers stock analysis, paper trading, AI coaching, expense benchmarking, and investment recommendations.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Tech Stack](#2-tech-stack)
3. [Project Structure](#3-project-structure)
4. [Setup & Installation](#4-setup--installation)
5. [Environment Variables](#5-environment-variables)
6. [Backend Architecture](#6-backend-architecture)
   - [main.py](#mainpy)
   - [config.py](#configpy)
   - [database.py](#databasepy)
   - [Auth Router](#auth-router)
   - [Stock Analysis Router](#stock-analysis-router)
   - [Trading Router](#trading-router)
   - [Meeting Router](#meeting-router)
   - [Expense Router](#expense-router)
   - [Recommendations Router](#recommendations-router)
7. [AI Agents (LangGraph)](#7-ai-agents-langgraph)
8. [Services Layer](#8-services-layer)
9. [Frontend Architecture](#9-frontend-architecture)
   - [Routing](#routing)
   - [Pages](#pages)
   - [Components](#components)
   - [Hooks](#hooks)
10. [Database Schema](#10-database-schema)
11. [API Reference](#11-api-reference)
12. [Data Sources](#12-data-sources)
13. [Feature Deep-Dives](#13-feature-deep-dives)

---

## 1. Project Overview

FinanceAI is a full-stack Indian finance platform with six distinct features:

| Feature | Description | Tech |
|---|---|---|
| **AI Stock Analyst** | Multi-agent technical + fundamental + sentiment analysis on any NSE/BSE or global stock | LangGraph, FinBERT, Groq, yfinance |
| **AI Finance Coach** | Live voice + text session with a personalised AI financial advisor | Web Speech API, Groq LLM, WebRTC-ready |
| **Paper Trading** | Trade real NSE/BSE stocks risk-free with ₹10L virtual capital | yfinance, MongoDB, Groq |
| **Expense Tracker** | Log monthly spending, compare vs HCES 2022-23 city benchmarks, get AI savings advice | MOSPI HCES data, Groq |
| **FD Recommender** | Compare live FD rates from 15 banks/NBFCs, personalised picks with tax-saving detection | Curated catalogue, Groq |
| **Mutual Funds** | Real-time NAV from AMFI, CAGR calculations, risk-based fund matching | mfapi.in, httpx async, Groq |

**Auth**: bcrypt password hashing + JWT (8-hour expiry). No Firebase dependency.  
**Database**: MongoDB Atlas (async Motor driver).  
**AI**: Groq (llama-3.3-70b-versatile for analysis, llama-3.1-8b-instant for routing).

---

## 2. Tech Stack

### Backend
| Library | Version | Purpose |
|---|---|---|
| FastAPI | ≥0.115 | Async REST API framework |
| Uvicorn | ≥0.30 | ASGI server |
| Motor | ≥3.3 | Async MongoDB driver |
| PyMongo | ≥4.6 | Sync MongoDB (for model helpers) |
| python-jose | ≥3.3 | JWT creation and validation |
| bcrypt | ≥4.0 | Password hashing |
| LangChain-Groq | ≥0.2 | Groq LLM integration |
| LangGraph | ≥0.2 | Multi-agent orchestration |
| yfinance | ≥0.2.50 | Stock price and metadata |
| pandas | ≥2.0 | Technical indicator calculations |
| httpx | ≥0.27 | Async HTTP (mfapi.in NAV fetch) |
| requests | ≥2.31 | Sync HTTP (news, Screener.in) |
| beautifulsoup4 | ≥4.12 | Web scraping (Screener.in) |
| pydantic | ≥2.0 | Request/response validation |
| python-dotenv | ≥1.0 | .env loading |

### Frontend
| Library | Version | Purpose |
|---|---|---|
| React | 18.3 | UI framework |
| React Router DOM | 6.28 | Client-side routing |
| Tailwind CSS | 3.x | Utility-first styling |
| Framer Motion | 11.13 | Animations and transitions |
| Recharts | 2.15 | Line charts, pie charts |
| Lucide React | 0.468 | SVG icon library |
| Axios | 1.7 | HTTP API calls |
| js-cookie | 3.0 | JWT cookie management |
| react-toastify | 10.0 | Toast notifications |

---

## 3. Project Structure

```
finalfinance-project/
│
├── DOCUMENTATION.md          ← This file
├── README.md                 ← Quick-start guide
│
├── backend/
│   ├── main.py               ← FastAPI app setup, CORS, router registration
│   ├── config.py             ← All env vars (Groq, MongoDB, JWT, HF, SERP)
│   ├── database.py           ← Async Motor client singleton
│   ├── requirements.txt      ← Python dependencies
│   ├── .env                  ← Local secrets (never committed)
│   │
│   ├── agents/
│   │   ├── __init__.py
│   │   └── stock_agent.py    ← LangGraph multi-agent + all 9 stock tools
│   │
│   ├── models/
│   │   ├── user.py           ← UserCreate, SigninRequest, UserOut
│   │   ├── portfolio.py      ← BuyRequest, SellRequest, PositionOut, PortfolioOut
│   │   └── meeting.py        ← CreateMeetingRequest, ChatRequest, ChatResponse
│   │
│   ├── routers/
│   │   ├── auth.py           ← POST /signup, /signin, GET /me
│   │   ├── stock_analysis.py ← POST /chat (SSE), GET /health, POST /explain
│   │   ├── trading.py        ← 12 paper-trading endpoints
│   │   ├── meeting.py        ← AI coach: create, chat, end, get
│   │   ├── expense.py        ← Expense CRUD + AI analysis
│   │   └── recommendations.py← FD and MF endpoints
│   │
│   └── services/
│       ├── trading_service.py    ← Portfolio CRUD, order engine, market data, AI
│       ├── meeting_service.py    ← Coach system prompt, context compression
│       ├── expense_service.py    ← HCES benchmarks, comparison, AI insights
│       ├── fd_service.py         ← FD catalogue, ranking, maturity calc, AI
│       └── mf_service.py         ← Fund catalogue, NAV fetch, CAGR, AI
│
└── frontend/
    ├── package.json
    ├── public/
    │   └── stockvideo.mp4        ← Login page background video
    │
    └── src/
        ├── App.js                ← Routes and auth state
        ├── index.js
        ├── index.css             ← Global styles (scrollbar, selection, body)
        ├── firebase.js           ← Stub (Firebase removed, using bcrypt+JWT)
        │
        ├── components/
        │   ├── Navbar.js         ← Top nav: links, profile dropdown, logout
        │   ├── Loader.js         ← Loading spinner
        │   ├── ProtectedRoute.js ← JWT guard (redirects to / if no token)
        │   ├── meeting/
        │   │   ├── CoachAvatar.js
        │   │   ├── UserAvatar.js
        │   │   ├── ChatTranscript.js
        │   │   ├── MeetingControls.js
        │   │   └── MutedIndicator.js
        │   └── trading/
        │       ├── AIAdvisorChat.js
        │       └── TradeModal.js
        │
        ├── hooks/
        │   └── useSpeech.js      ← Web Speech API (STT + TTS)
        │
        └── pages/
            ├── LoginPage.js
            ├── HomePage.js
            ├── StockAnalysisPage.js
            ├── TradingPage.js
            ├── StockDetailPage.js
            ├── MeetingSetupPage.js
            ├── MeetingLobbyPage.js
            ├── MeetingRoomPage.js
            ├── ExpensePage.js
            ├── ExpenseFormPage.js
            ├── ExpenseReportPage.js
            ├── FDPage.js
            └── MFPage.js
```

---

## 4. Setup & Installation

### Prerequisites
- Python 3.10+
- Node.js 18+
- MongoDB Atlas account (free tier works)
- Groq API key (free at console.groq.com)

### Clone & Install

```bash
git clone <your-repo-url>
cd finalfinance-project
```

### Backend

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate

# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
```

Create `backend/.env`:
```env
MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/financeai
JWT_SECRET=your_super_secret_jwt_key_32chars_min
GROQ_API_KEY=gsk_...
HF_API_KEY=hf_...          # Optional — FinBERT sentiment. Falls back to neutral.
SERP_API_KEY=              # Optional — Google News. Falls back to yfinance news.
GROQ_MODEL_MAIN=llama-3.3-70b-versatile
GROQ_MODEL_FAST=llama-3.1-8b-instant
```

Run the backend:
```bash
# Must be inside the backend/ directory
cd backend
python main.py
# Starts on http://localhost:8000
```

### Frontend

```bash
cd frontend
npm install
```

Create `frontend/.env`:
```env
REACT_APP_BACKEND_URL=http://localhost:8000/api/
```

Run the frontend:
```bash
npm start
# Opens http://localhost:3000
```

---

## 5. Environment Variables

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Secret key for signing JWTs (min 32 chars) |
| `GROQ_API_KEY` | Yes | Groq cloud API key |
| `GROQ_MODEL_MAIN` | Yes | Main LLM (llama-3.3-70b-versatile) |
| `GROQ_MODEL_FAST` | Yes | Fast/router LLM (llama-3.1-8b-instant) |
| `HF_API_KEY` | No | HuggingFace API key for FinBERT sentiment |
| `SERP_API_KEY` | No | SerpAPI key for Google News fetching |
| `JWT_EXPIRE_HOURS` | No | JWT expiry (default: 8) |
| `REACT_APP_BACKEND_URL` | Yes (FE) | Backend base URL for all API calls |

---

## 6. Backend Architecture

### main.py

FastAPI application entry point.

```python
app = FastAPI(title="FinanceAI Backend")

# CORS — allow React dev server
app.add_middleware(CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

# Route registration
app.include_router(auth.router,            prefix="/api/auth")
app.include_router(stock_analysis.router,  prefix="/api/stock")
app.include_router(trading.router,         prefix="/api/trading")
app.include_router(meeting.router,         prefix="/api/meeting")
app.include_router(expense.router,         prefix="/api/expense")
app.include_router(recommendations.router, prefix="/api/recommend")
```

Runs with `uvicorn` on `0.0.0.0:8000`.

---

### config.py

Single source of truth for all configuration. Reads from `.env` via `python-dotenv`.

```python
GROQ_API_KEY      = os.getenv("GROQ_API_KEY")
GROQ_MODEL_MAIN   = os.getenv("GROQ_MODEL_MAIN", "llama-3.3-70b-versatile")
GROQ_MODEL_FAST   = os.getenv("GROQ_MODEL_FAST", "llama-3.1-8b-instant")
MONGODB_URI       = os.getenv("MONGODB_URI")
MONGODB_DB        = os.getenv("MONGODB_DB", "financeai")
JWT_SECRET        = os.getenv("JWT_SECRET")
JWT_ALGO          = "HS256"
JWT_EXPIRE_HOURS  = int(os.getenv("JWT_EXPIRE_HOURS", "8"))
HF_API_KEY        = os.getenv("HF_API_KEY", "")
SERP_API_KEY      = os.getenv("SERP_API_KEY", "")

# Meeting context window config
MEETING_KEEP_RECENT   = 8    # Keep last N messages verbatim
MEETING_SUMMARY_EVERY = 10   # Compress after every N messages
MEETING_MAX_TOKENS    = 400  # Max tokens in summary
```

---

### database.py

Async MongoDB singleton using Motor.

```python
def get_db() -> AsyncIOMotorDatabase:
    # Returns the 'financeai' database object
    # Used as FastAPI dependency: db = Depends(get_db)
```

---

### Auth Router

**File**: `routers/auth.py`  
**Prefix**: `/api/auth`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/signup` | No | Register new user |
| POST | `/signin` | No | Login, returns JWT |
| GET | `/me` | Yes | Get current user profile |

**Auth flow**:
1. `POST /signup`: Hash password with bcrypt → store in `users` collection
2. `POST /signin`: Fetch user → `bcrypt.checkpw()` → create JWT → return token
3. JWT stored in browser cookie (`sessionToken`) and used as `Authorization: Bearer <token>`
4. `get_current_user` FastAPI dependency: decode JWT → return email → used in all protected routes

**JWT payload**: `{"sub": email, "exp": datetime + 8 hours}`

---

### Stock Analysis Router

**File**: `routers/stock_analysis.py`  
**Prefix**: `/api/stock`

#### Query Classification

Before every `/chat` request, a fast regex classifier determines query type:

```
"I'm new to investing. What should I do?"     → general
"Analyse RELIANCE — technical + fundamental"  → stock
"What is SIP?"                                → general
"Screen best momentum stocks today"           → stock
```

**Classifier logic**:
- Counts general patterns (what is, how to, explain, I'm new, suggest, advice, etc.)
- Counts stock patterns (analyse, technical, RSI, MACD, screen, undervalued, etc.)
- If strong stock signals (≥2) → stock
- If strong general signals (≥2) OR 1 general + no ticker-like words → general
- Default: stock

#### Path A — General Finance (LLM Direct)

Bypasses LangGraph. Uses `llm_fast` (8b) with a rich Indian finance knowledge base injected as system prompt.

**Knowledge base covers**:
- Investment vehicles: Stocks, MF, SIP, FD, PPF, NPS, ETF, ELSS, REITs
- Indian tax rules: LTCG (12.5% above ₹1.25L), STCG (20%), 80C deductions
- Risk profiles: Conservative / Moderate / Aggressive with specific product recommendations
- Age-based allocation: Rule of 100 (20s → 80% equity, 50s+ → 40% equity)
- Beginner roadmap: 5 steps from emergency fund to direct stocks
- NSE/BSE/SEBI: Index definitions, broker list, SEBI registration
- Concepts explained: P/E, RSI, diversification, SIP vs lumpsum, NAV, expense ratio, compounding

**Response format**: Structured bullet points with Next Steps and disclaimer.

#### Path B — Stock Analysis (LangGraph Multi-Agent)

Routes to the `analysis_graph` supervisor. See [Section 7](#7-ai-agents-langgraph) for full details.

**SSE Event Stream format**:
```json
{"type": "agent_start",  "agent": "technical_analyst"}
{"type": "tool_start",   "tool": "get_stock_quote"}
{"type": "tool_result",  "tool": "get_stock_quote", "data": {...}}
{"type": "token",        "content": "**Signal:** BUY — RSI at 42..."}
{"type": "done"}
{"type": "error",        "content": "Error message"}
```

#### POST /explain

Re-explains any assistant response in plain English for beginners. Uses analogies, defines every term, ends with one clear takeaway. Capped at 150-200 words.

---

### Trading Router

**File**: `routers/trading.py`  
**Prefix**: `/api/trading`

| Method | Path | Description |
|---|---|---|
| GET | `/portfolio` | Live portfolio with current prices and P&L |
| POST | `/buy` | Buy shares (symbol, qty) |
| POST | `/sell` | Sell shares (symbol, qty) |
| GET | `/history` | Trade history (last 50 trades) |
| GET | `/quote?symbol=` | Live price for one stock |
| GET | `/search?q=` | Search stocks by name/ticker |
| GET | `/watchlist` | Get watchlist with live prices |
| POST | `/watchlist` | Add symbol to watchlist |
| DELETE | `/watchlist/{symbol}` | Remove from watchlist |
| GET | `/market/overview` | All 54 stocks: gainers, losers |
| GET | `/stock/{symbol}/details` | OHLCV chart + metrics |
| GET | `/stock/{symbol}/ai` | Quick AI analysis (pros/cons/verdict) |
| GET | `/ai/recommend` | Pick 1 stock recommendation for user |
| POST | `/ai/advisor` | Chat with trading advisor |
| POST | `/reset` | Reset portfolio to ₹10,00,000 |

**Starting balance**: ₹10,00,000 (10 lakhs)  
**Universe**: 54 curated NSE stocks across all major sectors  
**Price source**: yfinance (real-time with caching)

---

### Meeting Router

**File**: `routers/meeting.py`  
**Prefix**: `/api/meeting`

| Method | Path | Description |
|---|---|---|
| POST | `/create` | Create new AI coach session |
| POST | `/{meeting_id}/chat` | Send message, get AI response |
| PUT | `/{meeting_id}/end` | End the session |
| GET | `/{meeting_id}` | Fetch full session with transcript |

**Session flow**:
1. User creates meeting with coach name + instructions (e.g. "You are Warren Buffett, give value investing advice")
2. Optionally paste a stock analysis document for context
3. Each `/chat` message is stored, response generated with full history
4. Context auto-compresses every 10 messages (keeps last 8 verbatim + rolling summary)
5. Voice in/out handled entirely on the frontend (Web Speech API)

---

### Expense Router

**File**: `routers/expense.py`  
**Prefix**: `/api/expense`

| Method | Path | Description |
|---|---|---|
| POST | `/submit` | Save monthly expense record |
| GET | `/history` | All months for current user |
| GET | `/report/{id}` | Full report with comparison |
| GET | `/ai/{id}` | AI-generated advice (cached) |

**Expense form fields**:
- `income`: Monthly net income (INR)
- `age`: User age (for age-adjusted benchmarks)
- `city_type`: metro / tier1 / tier2 / rural
- 12 spending categories: groceries, eating_out, housing, transportation, healthcare, education, entertainment, personal_care, clothing, emi_loans, savings, others

---

### Recommendations Router

**File**: `routers/recommendations.py`  
**Prefix**: `/api/recommend`

| Method | Path | Description |
|---|---|---|
| GET | `/fd/rates` | All FD rates (15 banks × 3 tenures × 2 age brackets) |
| POST | `/fd` | Personalised FD recommendations + AI explanation |
| GET | `/mf/funds` | Live NAV for all 20 curated funds |
| POST | `/mf` | Personalised MF recommendations + AI explanation |

**FD POST request**:
```json
{"age": 35, "amount": 150000, "tenure_years": 3}
```

**MF POST request**:
```json
{"age": 30, "risk": "moderate", "monthly_sip": 5000, "horizon_years": 5}
```

---

## 7. AI Agents (LangGraph)

**File**: `agents/stock_agent.py`

### Architecture

```
User Query
    │
    ▼
Supervisor Node (llm_fast — structured output)
    │
    ├──→ Technical Analyst   (llm_main + 3 tools)
    ├──→ Fundamental Analyst (llm_main + 2 tools)
    ├──→ Sentiment Analyst   (llm_fast + 1 tool)
    └──→ Screener Analyst    (llm_main + 1 tool)
    │
    ▼
SSE stream to frontend
```

Each specialist is a **ReAct agent** (Reason → Act → Observe loop) built with a custom `_make_worker()` factory.

### Supervisor Routing Rules

| Query type | Routed to |
|---|---|
| price / quote / RSI / MACD / chart | technical_analyst |
| P/E / valuation / undervalued / Graham | fundamental_analyst |
| news / sentiment / headlines | sentiment_analyst |
| screen / momentum / swing / best stocks | screener_analyst |
| compare X vs Y | fundamental_analyst |
| full analysis / analyse / deep dive | technical_analyst → fundamental_analyst |

**Hard limits**:
- Simple query: max 1 specialist
- "Full analysis": max 2 specialists (technical + fundamental)
- Never auto-adds sentiment unless explicitly asked

### Specialist Agents

#### Technical Analyst
**Tools**: `get_stock_quote`, `get_technical_indicators`, `get_historical_data`

**Indicators computed** (custom pandas):
- RSI-14 (Relative Strength Index)
- MACD (12/26/9 exponential moving averages)
- Bollinger Bands (20-period, ±2σ)
- SMA 20/50/200 + EMA 12/26
- Support / Resistance levels (pivot points)
- BUY/SELL/HOLD signal (rule-based from above indicators)

**get_historical_data** is only called when user explicitly says: chart, visualize, plot, history, price history, trend over time.

**Output format**:
```
**Signal:** BUY — RSI at 42 with MACD turning bullish.

**Key Strengths:**
- Price above SMA200, indicating long-term uptrend
- RSI in neutral zone with room to run
- MACD histogram turning positive

**Key Risks:**
- Bollinger upper band resistance at ₹2,850
- Volume below 20-day average

**Bottom Line:** The stock shows positive momentum; think of it like a car accelerating from 40 to 60 mph — it's moving up but hasn't hit top speed yet.
```

#### Fundamental Analyst
**Tools**: `get_fundamental_data`, `compare_stocks`

**Metrics fetched**:
- Valuation: P/E, Forward P/E, P/B, EV/EBITDA
- Profitability: ROE, ROA, Net Margin, Gross Margin, Operating Margin
- Growth: Revenue growth, Earnings growth
- Health: Debt/Equity, Current Ratio, Interest Coverage
- Intrinsic value: Graham Number, Margin of Safety %
- Verdict: Undervalued / Fairly Valued / Overvalued

#### Sentiment Analyst
**Tools**: `get_news_sentiment`

**Process**:
1. Fetch latest news (SerpAPI Google News if key set, else yfinance news)
2. Run each headline through **FinBERT** (ProsusAI/finbert via HuggingFace Inference API)
3. Aggregate: positive / neutral / negative distribution
4. Compute reputation score 0–100
5. Return: company, articles count, score, verdict, distribution, top 4 articles

**Fallback**: If HF_API_KEY not set, returns neutral result with a note.

#### Screener Analyst
**Tools**: `screen_stocks_by_strategy`

**Strategies supported**:
- Day-trading
- Momentum-Trading
- Long-term-investment
- Scalping
- Position-trading
- Swing-trading

**Method**: Scrapes Screener.in strategy pages with BeautifulSoup. Extracts stock symbols + key metrics.

### Ticker Resolution

The `resolve_ticker()` function handles:
- Explicit tickers: `TCS` → tries TCS, TCS.NS, TCS.BO
- Company names: `"Reliance Industries"` → Yahoo Finance search
- Fuzzy names: `"hdfc bank"`, `"silicon labs"` → similarity search
- Global stocks: `META`, `AAPL` → direct lookup

### All 9 Stock Tools

| Tool | What it fetches |
|---|---|
| `get_stock_quote` | Price, change%, day H/L, 52W H/L, volume, market cap, sector |
| `get_historical_data` | OHLCV time series, total return%, volatility, max drawdown, trend |
| `get_technical_indicators` | RSI, MACD, Bollinger Bands, SMAs, BUY/SELL/HOLD |
| `get_fundamental_data` | P/E, P/B, ROE, margins, Graham Number, MOS% |
| `get_balance_sheet` | Total assets, equity, debt, cash + revenue, profit, EBITDA |
| `get_news_sentiment` | FinBERT sentiment on latest news, reputation score 0–100 |
| `screen_stocks_by_strategy` | Top stocks matching the strategy from Screener.in |
| `compare_stocks` | Side-by-side comparison of 2 stocks (all metrics) |
| `compare_sector_peers` | Stock vs top 5 Indian sector peers |

---

## 8. Services Layer

### trading_service.py

All paper trading business logic. MongoDB collections: `portfolios`, `trades`, `watchlists`.

**Key functions**:

```python
get_or_create_portfolio(email)
    # Auto-initialises portfolio with ₹10,00,000 cash on first access

get_portfolio_with_live_prices(email)
    # Fetches all positions → live yfinance prices → computes P&L per position

execute_buy(email, symbol, qty)
    # Resolve ticker → get live price → check cash → create trade record → update portfolio

execute_sell(email, symbol, qty)
    # Check holdings ≥ qty → get live price → create trade record → update portfolio

get_market_overview()
    # Parallel fetch 54 stocks via ThreadPoolExecutor → sort into gainers/losers

get_ai_stock_analysis(symbol, ...)
    # Groq quick analysis: returns JSON with summary/pros/cons/verdict/signal

get_ai_advisor_response(email, budget, expected_return, risk, question)
    # Groq chat response with user's portfolio context + trading question
```

---

### meeting_service.py

AI coaching session management. MongoDB collection: `meetings`.

**Context compression** (triggered every 10 messages):
```
Old messages → Summarise to ~150 tokens
Keep last 8 messages verbatim
Result: [summary_msg, ...last_8_msgs]
```

This prevents context overflow for long sessions while preserving recent conversation.

**System prompt structure**:
```
You are {coachName}, {instructions}.

Rules:
- Only discuss finance and investing
- Ask clarifying questions when needed
- Be encouraging and educational
- Base advice on user's risk profile

[Optional: Uploaded stock analysis document]
```

---

### expense_service.py

HCES 2022-23 (Government of India MOSPI) benchmark data + AI insights.

**City-tier benchmark tables** (% of income per category):

| Category | Metro | Tier-1 | Tier-2 | Rural |
|---|---|---|---|---|
| Housing | 28% | 22% | 18% | 12% |
| Groceries | 18% | 20% | 22% | 26% |
| Transportation | 10% | 9% | 8% | 6% |
| ... | ... | ... | ... | ... |

**Age multipliers** applied on top (e.g., healthcare 1.0× for 18-25, 1.6× for 56+).

**AI analysis sections** (Groq):
1. Spending Snapshot — what's high vs low
2. Top 2-3 Cuts — specific actionable reductions
3. 50/30/20 Rule assessment
4. Investment suggestions for freed-up cash
5. One quick win achievable this month

---

### fd_service.py

FD rate catalogue for 15 banks/NBFCs (April 2026 rates):

**Bank types**: Govt Bank, Private Bank, Small Finance Bank, NBFC

**Rate structure per bank**:
```python
{
  "name": "SBI",
  "type": "Govt Bank",
  "tax_saving_available": True,
  "dicgc_insured": True,
  "rates": {
    "1y": {"general": 6.80, "senior": 7.30},
    "3y": {"general": 6.75, "senior": 7.25},
    "5y": {"general": 6.50, "senior": 7.00},
  }
}
```

**Recommendation logic**:
- Auto-detect senior citizen (age ≥ 60) → apply senior rates
- Auto-detect tax-saving eligibility (amount ≤ ₹1.5L) → force 5-year tenure, 80C badge
- Rank by maturity amount: `P × (1 + r/100)^n`
- Return top 5 with maturity amount, interest earned, badges

---

### mf_service.py

20 curated mutual funds across 5 risk levels + live NAV via mfapi.in.

**Fund catalogue sample**:
```python
{
  "name": "Parag Parikh Flexi Cap Fund",
  "scheme_code": "122639",
  "house": "PPFAS",
  "category": "Flexi Cap",
  "risk": "moderate",
  "min_sip": 1000,
  "description": "Global + domestic equity blend..."
}
```

**CAGR calculation**:
```python
# From mfapi.in full NAV history
cagr_1y = ((current_nav / nav_1y_ago) ** (1/1) - 1) * 100
cagr_3y = ((current_nav / nav_3y_ago) ** (1/3) - 1) * 100
cagr_5y = ((current_nav / nav_5y_ago) ** (1/5) - 1) * 100
```

**Risk-based age ceiling**:
- Age ≥ 56 → only low-risk funds
- Age ≥ 46 → max moderate-risk funds
- Else → filter by user's requested risk level

---

## 9. Frontend Architecture

### Routing

**File**: `src/App.js`

All routes except `/` are wrapped in `<ProtectedRoute>` which checks for `sessionToken` cookie.

```
/                     LoginPage
/home                 HomePage
/stocks               StockAnalysisPage
/trading              TradingPage
/trading/stock/:sym   StockDetailPage
/meeting-setup        MeetingSetupPage
/meeting-lobby        MeetingLobbyPage
/meeting-room         MeetingRoomPage
/expenses             ExpensePage
/expenses/new         ExpenseFormPage
/expenses/report/:id  ExpenseReportPage
/fd                   FDPage
/mf                   MFPage
```

**Auth state** (managed in `App.js`):
- `mail`: Loaded from `localStorage.userEmail`
- `sessionToken`: Stored in cookie via `js-cookie`
- Passed as prop to pages that need user identity

---

### Pages

#### LoginPage.js
Video background login/signup form. Uses `POST /api/auth/signup` and `/signin`. On success, saves token to cookie and email to localStorage, navigates to `/home`.

#### HomePage.js
Six animated feature cards (Framer Motion) linking to all features. Hero section with personalised greeting from `/api/auth/me`. Quick stock analysis prompts that pre-fill the analyst.

#### StockAnalysisPage.js
The main AI chat interface. Manages:
- SSE stream parsing (fetch with ReadableStream)
- Message list with role, agents[], tools[], cards[]
- Data card rendering (QuoteCard, TechCard, FundCard, SentimentCard, ScreenerCard, HistoricalChart, ComparisonCard)
- Custom markdown renderer (bold, italic, inline code, headers, bullet lists)
- "Explain simply" feature (POST `/api/stock/explain`)
- Chat download as `.txt`
- Session persistence (sessionStorage)
- Follow-up suggestion chips

#### TradingPage.js
5-tab paper trading platform. Live portfolio with P&L, buy/sell via TradeModal, watchlist, trade history, and a Learn tab with 6 educational tips. Includes AIAdvisorChat sidebar.

#### StockDetailPage.js
Stock-specific deep-dive. Period selector (1W/1M/3M/6M/1Y), OHLCV Recharts line chart, metrics table, business description, quick AI analysis. Trade button opens TradeModal.

#### MeetingSetupPage.js → MeetingLobbyPage.js → MeetingRoomPage.js
Three-step AI coaching flow. Setup creates the session; Lobby tests mic/camera; Room handles the live voice + text conversation with turn management (IDLE / PROCESSING / COACH_SPEAKING / USER_LISTENING).

#### ExpensePage.js → ExpenseFormPage.js → ExpenseReportPage.js
Three-step expense tracking. History shows all months with savings rates colour-coded. Form has 12 spending categories. Report shows pie chart, benchmark comparison table, insights panel, and AI advice (loaded lazily on button click).

#### FDPage.js
Toggle between live rates table (all 15 banks) and personalised recommendation form. Result shows top-5 FD cards with maturity breakdown + Groq AI explanation.

#### MFPage.js
Toggle between all-funds table (with risk filter and 1Y/3Y/5Y returns) and recommendation form. Result shows top-5 fund cards with CAGR badges + SIP corpus projection + Groq AI explanation.

---

### Components

#### Navbar.js
Fixed top navigation. Desktop: horizontal link bar with active highlight. Mobile: hamburger → 2-column grid. Profile dropdown with user avatar/initials, name, email, and logout button. Click-away overlay closes dropdowns.

#### ProtectedRoute.js
Reads `sessionToken` from cookie. If present, renders children; else redirects to `/`.

#### TradeModal.js
Buy/Sell form modal. Shows current price (live), quantity input, total cost/proceeds. Validates funds/holdings before submit. Calls `POST /api/trading/buy` or `/sell`.

#### AIAdvisorChat.js
Trading advisor sidebar. User inputs budget, expected return %, risk level, and question. Calls `POST /api/trading/ai/advisor`. Displays chat history.

#### useSpeech.js (Hook)
Web Speech API wrapper.

```javascript
const { transcript, isListening, isSpeaking, startListening,
        stopListening, speak, stopSpeaking } = useSpeech();
```

- `startListening()`: Opens microphone, builds transcript in real-time
- `stopListening()`: Closes mic, sets `userFinishedSpeaking = true`
- `speak(text)`: Uses `SpeechSynthesisUtterance` to read text aloud
- Browser support: Chrome/Edge full, Safari partial, Firefox limited

---

## 10. Database Schema

MongoDB database: `financeai`

### Collection: `users`
```json
{
  "_id": ObjectId,
  "email": "user@example.com",       // unique index
  "name": "Meher Archana",
  "phone": "9876543210",
  "password": "$2b$12$...",           // bcrypt hash
  "created_at": ISODate
}
```

### Collection: `portfolios`
```json
{
  "_id": ObjectId,
  "email": "user@example.com",       // unique index
  "cash": 850000.00,                 // remaining virtual cash
  "positions": [
    {
      "symbol": "RELIANCE.NS",
      "name": "Reliance Industries",
      "qty": 10,
      "avg_cost": 2450.75
    }
  ],
  "watchlist": ["TCS.NS", "INFY.NS"],
  "created_at": ISODate
}
```

### Collection: `trades`
```json
{
  "_id": ObjectId,
  "email": "user@example.com",
  "type": "buy",                     // "buy" | "sell"
  "symbol": "RELIANCE.NS",
  "name": "Reliance Industries",
  "qty": 10,
  "price": 2450.75,
  "total": 24507.50,
  "timestamp": ISODate
}
```

### Collection: `meetings`
```json
{
  "_id": ObjectId,
  "email": "user@example.com",
  "coach_name": "Warren Buffett",
  "instructions": "Give value investing advice...",
  "document_context": "Stock analysis text...",  // optional
  "conversation": [
    {"role": "user",      "content": "Should I buy Reliance?"},
    {"role": "assistant", "content": "Let me analyse the value..."}
  ],
  "status": "active",                // "active" | "ended"
  "created_at": ISODate,
  "ended_at": ISODate
}
```

### Collection: `expenses`
```json
{
  "_id": ObjectId,
  "email": "user@example.com",
  "month": "2026-04",               // YYYY-MM
  "income": 80000,
  "age": 28,
  "city_type": "metro",
  "expenses": {
    "groceries": 8000,
    "eating_out": 4000,
    "housing": 22000,
    "transportation": 5000,
    "healthcare": 2000,
    "education": 0,
    "entertainment": 3000,
    "personal_care": 2000,
    "clothing": 1500,
    "emi_loans": 10000,
    "savings": 15000,
    "others": 2000
  },
  "benchmarks": { ... },            // generated at submit time
  "ai_analysis": "...",             // cached Groq response
  "created_at": ISODate
}
```

---

## 11. API Reference

### Authentication

```
POST   /api/auth/signup     Body: {email, name, phone, password}
POST   /api/auth/signin     Body: {email, password} → {token, email}
GET    /api/auth/me         Header: Authorization: Bearer <token> → {name, email, profile}
```

### Stock Analysis

```
GET    /api/stock/health    → {status, agents[]}
POST   /api/stock/chat      Body: {prompt, threadId, responseId, history[]} → SSE stream
POST   /api/stock/explain   Body: {response: "..."} → SSE stream
```

### Paper Trading

```
GET    /api/trading/portfolio                → {cash, net_worth, positions[], total_pl}
POST   /api/trading/buy                     Body: {symbol, qty}
POST   /api/trading/sell                    Body: {symbol, qty}
GET    /api/trading/history                 → [{type, symbol, qty, price, total, timestamp}]
GET    /api/trading/quote?symbol=TCS.NS     → {symbol, price, change_pct, ...}
GET    /api/trading/search?q=reliance       → [{symbol, name, price}]
GET    /api/trading/watchlist               → [{symbol, price, change_pct}]
POST   /api/trading/watchlist               Body: {symbol}
DELETE /api/trading/watchlist/{symbol}
GET    /api/trading/market/overview         → {gainers[], losers[], all[]}
GET    /api/trading/stock/{symbol}/details  Query: ?period=6mo → {chart_data[], metrics}
GET    /api/trading/stock/{symbol}/ai       → {summary, pros[], cons[], signal, verdict}
GET    /api/trading/ai/recommend            → {symbol, name, reason, signal}
POST   /api/trading/ai/advisor              Body: {budget, expected_return, risk, question}
POST   /api/trading/reset                   → {message, new_balance}
```

### AI Coach Meetings

```
POST   /api/meeting/create              Body: {coachName, instructions, documentContext?}
POST   /api/meeting/{id}/chat           Body: {message}
PUT    /api/meeting/{id}/end
GET    /api/meeting/{id}                → {conversation[], coach_name, status}
```

### Expense Tracker

```
POST   /api/expense/submit              Body: {income, age, city_type, ...12 categories}
GET    /api/expense/history             → [{month, income, expenses, ...}]
GET    /api/expense/report/{id}         → {expenses, benchmarks, comparison, insights}
GET    /api/expense/ai/{id}             → {ai_analysis: "..."}
```

### FD & MF Recommendations

```
GET    /api/recommend/fd/rates          → [{bank, type, rates{1y,3y,5y}}]
POST   /api/recommend/fd                Body: {age, amount, tenure_years}
GET    /api/recommend/mf/funds          → [{name, nav, cagr_1y, cagr_3y, cagr_5y, ...}]
POST   /api/recommend/mf                Body: {age, risk, monthly_sip, horizon_years}
```

All endpoints except `/api/auth/signup` and `/api/auth/signin` require:
```
Authorization: Bearer <jwt_token>
```

---

## 12. Data Sources

| Feature | Source | Type | Notes |
|---|---|---|---|
| Stock prices | yfinance (Yahoo Finance) | Real-time | NSE/BSE + global |
| Technical indicators | Computed (pandas) | Derived | RSI, MACD, Bollinger in-house |
| Fundamental data | yfinance | Real-time | P/E, ROE, Graham Number |
| News | SerpAPI (Google News) | Real-time | Falls back to yfinance news |
| Sentiment | FinBERT (HuggingFace) | ML model | ProsusAI/finbert |
| Stock screener | Screener.in | Scraped | Strategy-based stock lists |
| MF NAV | mfapi.in (AMFI official) | Real-time | Free API, full history |
| MF CAGR | Calculated | Derived | From mfapi.in historical NAV |
| FD rates | Curated catalogue | Static (April 2026) | 15 banks/NBFCs |
| Expense benchmarks | HCES 2022-23 (MOSPI) | Static | Govt household survey |
| City rental costs | NoBroker Report 2024 | Static | Housing % by city tier |
| Savings guidance | RBI Household Finance | Static | Recommended savings rates |
| AI responses | Groq (llama-3.3-70b) | Real-time | All natural language analysis |

---

## 13. Feature Deep-Dives

### How SSE Streaming Works

```
Frontend                              Backend (FastAPI)
   │                                       │
   │  POST /api/stock/chat                 │
   │──────────────────────────────────────→│
   │                                       │ Start LangGraph
   │  data: {"type":"agent_start", ...}   │ ←─ Supervisor routes to Technical
   │←──────────────────────────────────────│
   │  data: {"type":"tool_start", ...}    │ ←─ Tool call begins
   │←──────────────────────────────────────│
   │  data: {"type":"tool_result", ...}   │ ←─ Full data payload (for card)
   │←──────────────────────────────────────│
   │  data: {"type":"token", ...}         │ ←─ LLM token (repeated per token)
   │←──────────────────────────────────────│
   │  data: {"type":"done"}               │ ←─ Stream complete
   │←──────────────────────────────────────│
```

Frontend parses events with a `ReadableStream` reader. Each `tool_result` triggers a data card render. Each `token` appends to the current message bubble. The cursor blinks while streaming.

---

### How General Finance Q&A Works

```
User: "I'm new to investing, what should I do?"
          │
          ▼
_classify_query()
  → g=3 (new to, what should, my finance)
  → s=0
  → "general"
          │
          ▼
llm_fast + _GENERAL_FINANCE_SYSTEM (1200-token knowledge base)
          │
          ▼
Streaming response with bullet points + Next Steps
          │
          ▼
User sees: structured beginner advice (no stock tools run)
```

---

### How Paper Trading P&L Works

```python
# On every portfolio fetch:
for position in portfolio["positions"]:
    live_price = yfinance.Ticker(position["symbol"]).fast_info.last_price
    cost_basis = position["qty"] * position["avg_cost"]
    current_value = position["qty"] * live_price
    gain_loss = current_value - cost_basis
    gain_pct = (gain_loss / cost_basis) * 100

net_worth = cash + sum(position["current_value"] for all positions)
total_pl = net_worth - 10_00_000  # vs starting capital
```

---

### How Meeting Context Compression Works

```
Message 1  (user)
Message 2  (assistant)
...
Message 10 (user)  ← triggers compression
          │
          ▼
Messages 1-2 → Groq summarise → "User asked about SIP basics. Coach explained..."
Messages 3-10 → kept verbatim
          │
          ▼
New conversation context:
[summary_message] + [messages 3-10]
```

This keeps token usage bounded while preserving recent context.

---

### How CAGR is Calculated

```python
# mfapi.in returns full NAV history: [{date, nav}]
# Sorted descending (newest first)

current_nav = history[0]["nav"]           # Today's NAV
nav_1y_ago  = history[252]["nav"]         # ~252 trading days ago
nav_3y_ago  = history[756]["nav"]         # ~756 trading days ago

cagr_1y = ((current_nav / nav_1y_ago) ** (1/1) - 1) * 100
cagr_3y = ((current_nav / nav_3y_ago) ** (1/3) - 1) * 100
cagr_5y = ((current_nav / nav_5y_ago) ** (1/5) - 1) * 100
```

---

*Documentation generated for FinanceAI v1.0 — April 2026*
https://microdata.gov.in/NADA/index.php/catalog/237
can this be helpful
Yes, this is actually perfect for your research paper. Here's why:

What this link is:

microdata.gov.in is the official National Data Archive (NADA) portal run by MOSPI, Government of India
Catalog ID 237 is the official entry for HCES 2022-23 microdata
This is more citable than the summary PDF because it's a permanent catalog record with a stable URL
How to cite it in your research paper (APA 7th edition):


Ministry of Statistics and Programme Implementation (MOSPI). (2024). 
Household Consumption Expenditure Survey (HCES) 2022-23 [Dataset]. 
National Data Archive, Government of India. 
https://microdata.gov.in/NADA/index.php/catalog/237
IEEE format (if your college uses it):


MOSPI, "Household Consumption Expenditure Survey 2022-23," 
National Data Archive, Govt. of India, 2024. [Online]. 
Available: https://microdata.gov.in/NADA/index.php/catalog/237
Tips for your paper:

Note the access date when you visit — add "Accessed: April 2026" at the end
On the catalog page there's usually a DOI or persistent identifier — use that if available, it's even more stable than the URL
The catalog page also lists the survey methodology, which you can reference for your Literature Survey chapter
This is a strong, primary government source — your teachers will be satisfied with this citation.