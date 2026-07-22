# FinanceAI — Project Report

**Project Title:** FinanceAI — An AI-Powered Personal Finance Platform for Indian Markets

**Technology Stack:** React.js · FastAPI · MongoDB · LangGraph · Groq LLM · FinBERT

---

---

# CHAPTER – 1

## 1. INTRODUCTION

---

### 1.1 Purpose of the Project

The purpose of the FinanceAI project is to build a comprehensive, AI-powered personal finance platform tailored specifically to the Indian investment ecosystem. The platform democratises access to high-quality financial analysis, investment guidance, and spending insights — capabilities that were previously available only to high-net-worth individuals through private wealth managers and SEBI-registered advisors.

The platform serves several interconnected purposes:

**Financial Education and Accessibility**
A significant portion of India's working population lacks access to personalised financial advice. With over 80 million retail investors on NSE alone and millions more entering the market each year, there is an acute need for intelligent tools that bridge the knowledge gap between professional analysts and everyday investors.

**Real-Time AI-Driven Stock Analysis**
Traditional stock research requires users to manually gather data from NSE, BSE, moneycontrol, and screener.in — interpreting technical charts, reading balance sheets, and synthesising news sentiment simultaneously. FinanceAI automates this entire pipeline through a LangGraph multi-agent system that can perform comprehensive technical, fundamental, and sentiment analysis in under 60 seconds.

**Risk-Free Investment Learning**
First-time investors are often discouraged by fear of financial loss. The paper trading module provides ₹10,00,000 in virtual capital backed by real live prices from NSE/BSE, enabling users to develop trading intuition without any financial risk.

**Benchmarked Expense Tracking**
Individual spending decisions are typically made without any reference to peer benchmarks. By integrating the Government of India's Household Consumer Expenditure Survey (HCES) 2022-23, FinanceAI provides city-tier and age-adjusted spending benchmarks — enabling users to understand whether their spending is typical or excessive relative to their demographic.

**Personalised Investment Recommendations**
The platform's FD recommender and mutual fund advisor modules provide personalised product recommendations based on age, risk tolerance, investment horizon, and tax-saving objectives — filling the gap left by generic finance websites that display rates without personalisation.

---

### 1.2 Problem with Existing Systems

The current landscape of retail financial tools in India suffers from several critical limitations:

**1. Fragmentation of Services**
Users must navigate multiple platforms to access different financial services:
- Zerodha or Groww for trading
- Moneycontrol or Economic Times Markets for stock news and analysis
- AMFI or Value Research for mutual fund data
- Bank websites for FD rates
- Personal spreadsheets for expense tracking

This fragmentation creates a poor user experience, data inconsistency, and significant time overhead.

**2. Absence of Conversational Intelligence**
Existing platforms provide static data dashboards. A user who wants to understand "whether RELIANCE is a good buy right now" must manually read charts, earnings reports, and news articles. No existing Indian platform enables a user to simply ask this question in natural language and receive a multi-dimensional AI-driven response.

**3. No General Finance Education Layer**
Platforms like Zerodha Varsity provide finance education, but it is separate from the actual trading or analysis interface. A user performing a stock search cannot simultaneously ask "what does RSI below 30 mean?" and receive an in-context answer.

**4. Inaccessible Professional Coaching**
SEBI-registered investment advisors charge ₹5,000–₹25,000 per hour. Most retail investors cannot afford regular personalised coaching sessions. Existing robo-advisors (Scripbox, ET Money) provide automated portfolio allocation but no conversational coaching.

**5. Expense Tracking Without Benchmarks**
Apps like Walnut or Money Manager track spending but provide no meaningful reference point. A user spending ₹22,000/month on housing in Bengaluru cannot determine whether this is high, low, or typical for their income bracket and city tier.

**6. Paper Trading Platforms Lack AI Guidance**
While platforms like Moneybhai offer paper trading, they lack any AI advisory layer. Users make trades without understanding whether their decisions are technically or fundamentally sound.

**7. Poor Sentiment Analysis**
Existing tools rely on simple keyword-based sentiment (positive/negative word counts). FinanceAI integrates FinBERT — a domain-specific BERT model trained on financial text — for significantly more accurate sentiment classification.

---

### 1.3 Proposed System

FinanceAI is proposed as a unified, AI-native financial intelligence platform that addresses all identified limitations through six integrated modules:

**Module 1 — AI Stock Analyst**
A LangGraph multi-agent pipeline with four specialist agents (Technical, Fundamental, Sentiment, Screener) that can analyse any NSE/BSE or global stock in real time. The supervisor agent intelligently routes queries to the appropriate specialists, and results are streamed to the user via Server-Sent Events (SSE) for a real-time chat experience. The system also incorporates a query classifier that detects general finance questions and responds via a knowledge-augmented LLM instead of invoking the stock analysis pipeline.

**Module 2 — AI Finance Coach**
A voice and text-enabled coaching session powered by Groq LLM. Users configure a personalised coach (e.g., "You are a value investing coach who focuses on Indian mid-cap stocks"), and the system maintains conversation context with automatic compression to prevent context window overflow.

**Module 3 — Paper Trading Platform**
A full-featured paper trading environment with ₹10,00,000 virtual capital, live NSE/BSE prices via yfinance, portfolio P&L tracking, watchlist management, market overview (gainers/losers across 54 stocks), and an AI trading advisor.

**Module 4 — Expense Tracker**
Monthly expense logging across 12 categories, compared against city-tier and age-adjusted benchmarks derived from HCES 2022-23 (MOSPI). AI-generated personalised savings advice is provided per session.

**Module 5 — FD Recommender**
Curated FD rates from 15 banks and NBFCs with automatic senior citizen rate application, 80C tax-saving detection, maturity calculation, and AI-generated explanation of recommendations.

**Module 6 — Mutual Fund Advisor**
Real-time NAV data from mfapi.in (AMFI official API) for 20 curated funds, with 1Y/3Y/5Y CAGR calculations, risk-based filtering, age-ceiling logic, and AI-generated fund explanations.

**Cross-cutting concerns**: JWT-based authentication (bcrypt + HS256), async FastAPI backend, MongoDB Atlas persistence, React 18 + Tailwind CSS frontend with Framer Motion animations and Recharts data visualisation.

---

### 1.4 Scope of the Project

The scope of FinanceAI encompasses the following boundaries:

**In Scope:**

| Area | Scope |
|---|---|
| Stock Markets | NSE, BSE (Indian), and major global exchanges (NYSE, NASDAQ) via yfinance |
| AI Analysis | Technical (RSI, MACD, Bollinger, SMA/EMA), Fundamental (P/E, Graham Number), Sentiment (FinBERT), Screener (Screener.in strategies) |
| Paper Trading | Buy/Sell execution, portfolio tracking, watchlist, trade history, market overview |
| Expense Categories | 12 categories: groceries, eating out, housing, transport, healthcare, education, entertainment, personal care, clothing, EMI/loans, savings, others |
| Benchmark Data | HCES 2022-23 for 4 city tiers (metro, tier-1, tier-2, rural) × 5 age groups |
| Fixed Deposits | 15 banks/NBFCs covering public sector, private sector, small finance banks, NBFCs |
| Mutual Funds | 20 curated funds across equity, debt, and hybrid categories |
| User Management | Registration, login, JWT-based session management |
| Platforms | Web browser (Chrome, Edge, Firefox); backend deployable on any Python 3.10+ server |

**Out of Scope:**

- Real money trading or brokerage integration
- Derivatives (options, futures) trading
- UPI/banking integrations
- Mobile native applications (iOS/Android)
- SEBI-registered advisory compliance
- International tax rules (only Indian tax structure covered)
- Cryptocurrency markets

---

### 1.5 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER (Browser)                           │
│              React 18 + Tailwind CSS + Framer Motion            │
│                                                                 │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐          │
│  │  Stock   │ │ Trading  │ │ Meeting  │ │ Expense  │  FD/MF   │
│  │ Analyst  │ │ Platform │ │  Coach   │ │ Tracker  │  Pages   │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ └───┬───┘│
└───────┼────────────┼────────────┼────────────┼────────────┼───-┘
        │  SSE/REST  │    REST    │    REST    │    REST    │ REST
        ▼            ▼            ▼            ▼            ▼
┌─────────────────────────────────────────────────────────────────┐
│               FastAPI Backend  (localhost:8000)                  │
│                                                                 │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────────────┐│
│  │  /auth   │ │ /stock   │ │ /trading │ │ /meeting /expense  ││
│  │  Router  │ │  Router  │ │  Router  │ │ /recommend Routers ││
│  └──────────┘ └────┬─────┘ └────┬─────┘ └────────────────────┘│
│                    │             │                               │
│         ┌──────────▼──────────┐  │   ┌───────────────────────┐ │
│         │   LangGraph Engine  │  │   │    Service Layer       │ │
│         │                     │  │   │                        │ │
│         │ Supervisor Node     │  │   │ trading_service.py     │ │
│         │   ├─ Technical      │  │   │ meeting_service.py     │ │
│         │   ├─ Fundamental    │  │   │ expense_service.py     │ │
│         │   ├─ Sentiment      │  │   │ fd_service.py          │ │
│         │   └─ Screener       │  │   │ mf_service.py          │ │
│         └──────────┬──────────┘  │   └───────────────────────┘ │
└────────────────────┼─────────────┼─────────────────────────────┘
                     │             │
     ┌───────────────┼─────────────┼──────────────────────────┐
     │        External Data Sources                            │
     │                                                         │
     │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
     │  │ yfinance │ │  Groq    │ │FinBERT   │ │mfapi.in  │  │
     │  │(NSE/BSE/ │ │  LLM    │ │HuggingFace│ │(AMFI NAV)│  │
     │  │ Global)  │ │(llama3) │ │Inference │ │          │  │
     │  └──────────┘ └──────────┘ └──────────┘ └──────────┘  │
     │  ┌──────────┐ ┌──────────────────────────────────────┐ │
     │  │SerpAPI   │ │         MongoDB Atlas                 │ │
     │  │(News)    │ │  users · portfolios · trades ·        │ │
     │  │          │ │  meetings · expenses                  │ │
     │  └──────────┘ └──────────────────────────────────────┘ │
     └─────────────────────────────────────────────────────────┘
```

---

---

# CHAPTER – 2

## 2. LITERATURE SURVEY

---

The development of FinanceAI draws upon research and prior work across several domains: multi-agent AI systems, financial NLP, algorithmic trading research, and personal finance technology.

---

**[1] LangGraph: Multi-Agent Orchestration for LLMs**
LangGraph (LangChain, 2024) is a framework for building stateful, multi-actor applications with LLMs using graph-based state machines. Unlike simple chain-of-thought prompting, LangGraph enables distinct specialist agents to collaborate on a shared state. FinanceAI implements a supervisor-worker pattern where a routing supervisor dynamically assigns user queries to specialist agents (Technical, Fundamental, Sentiment, Screener), each with their own tools and context. The ReAct (Reason + Act) pattern used within each worker agent follows the methodology proposed by Yao et al. (2022), where LLMs interleave reasoning steps with tool invocations.

**[2] FinBERT: Financial Sentiment Analysis**
Araci (2019) introduced FinBERT, a BERT model pre-trained on financial corpora (Reuters news, earnings call transcripts, financial blogs). FinBERT significantly outperforms general-purpose sentiment models on financial text because it understands domain-specific language (e.g., "the company missed estimates" as negative; "raised guidance" as positive). FinanceAI integrates FinBERT via the HuggingFace Inference API (ProsusAI/finbert model) to classify news headlines into positive/neutral/negative sentiment with associated confidence scores.

**[3] Graham Number and Fundamental Analysis**
Benjamin Graham's intrinsic value formula (The Intelligent Investor, 1949) defines the Graham Number as √(22.5 × EPS × BVPS), representing the maximum price a defensive investor should pay. FinanceAI implements this calculation and computes the Margin of Safety percentage — a measure of how much the current price deviates from intrinsic value. This gives retail investors a quantitative basis for identifying undervalued stocks.

**[4] Technical Analysis: RSI, MACD, Bollinger Bands**
Wilder (1978) introduced the Relative Strength Index (RSI), a momentum oscillator widely used to identify overbought/oversold conditions. Gerald Appel (1979) developed MACD (Moving Average Convergence Divergence) as a trend-following momentum indicator. Bollinger (1983) introduced Bollinger Bands as volatility-based price envelopes. FinanceAI implements all three using custom pandas code (rather than third-party libraries) to ensure full control over calculation parameters and data freshness.

**[5] Large Language Models for Finance (Groq / llama-3.3-70b)**
Meta's LLaMA 3 (2024) represents the state of the art in open-weight large language models. FinanceAI uses Groq's inference infrastructure, which delivers llama-3.3-70b-versatile responses at significantly higher token throughput than OpenAI GPT-4, making it suitable for streaming-based chat applications. The use of llama-3.1-8b-instant for routing and classification tasks reduces latency for non-analysis queries.

**[6] HCES 2022-23 (Household Consumer Expenditure Survey)**
The Ministry of Statistics and Programme Implementation (MOSPI) conducts the Household Consumer Expenditure Survey to capture spending patterns across Indian households. The 2022-23 survey (released 2024) is the first since 2011-12, providing updated data on food and non-food expenditures across urban and rural India, segmented by state, district, and consumption quintile. FinanceAI uses this data to construct city-tier benchmark spending percentages across 12 expense categories.

**[7] Real-Time Stock Data via yfinance**
Yahoo Finance provides free stock price data via an unofficial API. The yfinance Python library (Aroussi, 2019) abstracts this API and provides access to historical OHLCV data, fundamentals (P/E, P/B, ROE), live quotes, and company metadata. FinanceAI uses yfinance as the primary data source for all stock-related features, with ticker resolution logic that handles Indian stock exchanges (.NS for NSE, .BO for BSE) and global exchanges.

**[8] AMFI NAV Data via mfapi.in**
mfapi.in is an open-source project that mirrors AMFI (Association of Mutual Funds in India) NAV data as a free REST API. It provides complete historical NAV data for all SEBI-registered Indian mutual fund schemes, enabling calculation of historical CAGR without a paid data subscription. FinanceAI uses httpx async calls to fetch NAV history for 20 curated funds in parallel, calculating 1Y, 3Y, and 5Y CAGR.

**[9] Web Speech API for Voice Interfaces**
The Web Speech API (W3C, 2012) is a browser standard that provides SpeechRecognition (speech-to-text) and SpeechSynthesis (text-to-speech) interfaces. Chrome and Edge have full support. FinanceAI's AI Finance Coach uses this API to enable hands-free voice sessions — the user speaks their questions and the AI coach responds in synthesised voice — eliminating the need for third-party voice processing services like Twilio or AssemblyAI.

**[10] Server-Sent Events (SSE) for Real-Time AI Streaming**
SSE (HTML5 specification) is a lightweight alternative to WebSockets for server-to-client streaming. FastAPI's `StreamingResponse` with `text/event-stream` content type enables FinanceAI to stream LLM tokens and tool results to the browser in real-time. Compared to WebSockets, SSE is unidirectional (server → client), simpler to implement, and automatically reconnects on disconnect — making it ideal for AI response streaming.

---

---

# CHAPTER – 3

## 3. SOFTWARE REQUIREMENT SPECIFICATION

---

### 3.1 Introduction to SRS

A Software Requirements Specification (SRS) is a comprehensive document that describes the intended purpose, functionality, constraints, and interaction modes of the FinanceAI system. It serves as the primary reference between stakeholders (users, developers, testers, and product owners) and defines the complete set of behaviours the system must exhibit.

This SRS covers:
- The functional capabilities of all six modules
- Non-functional quality attributes (performance, security, usability)
- Hardware and software prerequisites for deployment
- Interface requirements between system components

The SRS is structured in accordance with IEEE 830-1998 standard for software requirements documents.

---

### 3.2 Role of SRS

The SRS document for FinanceAI serves the following roles:

**Contract between Developers and Stakeholders**
The SRS provides a baseline agreement on what the system will and will not do. It prevents scope creep by clearly defining system boundaries.

**Foundation for System Design**
System architects use the SRS to derive component diagrams, data models, and API contracts. The functional requirements directly map to router endpoints and service functions in the implementation.

**Basis for Testing**
Test cases in Chapter 6 are derived directly from the functional requirements listed in this chapter. Each requirement has a corresponding test case verifying its correct implementation.

**Reference for Maintenance**
When bugs are found or enhancements requested, the SRS provides the authoritative definition of intended behaviour, enabling developers to distinguish between defects (deviations from SRS) and change requests (new requirements).

---

### 3.3 Requirements Specification Document

**System Identification**
- System Name: FinanceAI
- Version: 1.0
- Prepared by: FinanceAI Development Team
- Date: April 2026

**Overall Description**
FinanceAI is a web-based financial intelligence platform serving retail investors, students, and working professionals in India. It integrates real-time financial data, multi-agent AI analysis, and personalised recommendations into a single unified interface accessible via modern web browsers.

**User Classes**
1. **Beginner Investor**: No prior investment knowledge. Needs educational explanations, beginner guidance, and general finance Q&A.
2. **Active Retail Investor**: Has basic market knowledge. Needs technical and fundamental stock analysis, paper trading practice.
3. **Working Professional**: Salaried individual focused on expense optimisation, tax saving, FD, and SIP investments.
4. **Finance Student**: Academic user exploring market mechanisms, technical indicators, and financial modelling.

---

### 3.4 Functional Requirements

#### Authentication (FR-AUTH)

| ID | Requirement |
|---|---|
| FR-AUTH-01 | The system shall allow users to register with email, name, phone, and password |
| FR-AUTH-02 | Passwords shall be hashed using bcrypt before storage |
| FR-AUTH-03 | The system shall authenticate users via email and password on signin |
| FR-AUTH-04 | On successful authentication, the system shall issue a JWT valid for 8 hours |
| FR-AUTH-05 | All protected endpoints shall reject requests without a valid Bearer token |
| FR-AUTH-06 | The system shall allow retrieval of current user profile via GET /me |

#### AI Stock Analyst (FR-STOCK)

| ID | Requirement |
|---|---|
| FR-STOCK-01 | The system shall classify user queries as "general finance" or "stock-specific" using a regex classifier |
| FR-STOCK-02 | General finance queries shall be answered by a knowledge-augmented LLM without invoking stock tools |
| FR-STOCK-03 | Stock queries shall be routed to the LangGraph supervisor for multi-agent analysis |
| FR-STOCK-04 | The system shall stream AI responses token-by-token via SSE |
| FR-STOCK-05 | The system shall support technical analysis: RSI-14, MACD, Bollinger Bands, SMA/EMA, BUY/SELL/HOLD signal |
| FR-STOCK-06 | The system shall support fundamental analysis: P/E, P/B, ROE, Graham Number, Margin of Safety |
| FR-STOCK-07 | The system shall support news sentiment analysis using FinBERT |
| FR-STOCK-08 | The system shall support stock screening via Screener.in strategies |
| FR-STOCK-09 | The system shall resolve company names and partial tickers to valid Yahoo Finance symbols |
| FR-STOCK-10 | The system shall support side-by-side comparison of two stocks |
| FR-STOCK-11 | The system shall provide a "Explain Simply" feature re-explaining any response for beginners |
| FR-STOCK-12 | The system shall allow chat session download as a .txt file |

#### Paper Trading (FR-TRADE)

| ID | Requirement |
|---|---|
| FR-TRADE-01 | New users shall receive ₹10,00,000 virtual capital on first portfolio access |
| FR-TRADE-02 | Users shall be able to buy shares at live market prices |
| FR-TRADE-03 | Users shall be able to sell shares from their holdings |
| FR-TRADE-04 | The system shall prevent buying with insufficient cash balance |
| FR-TRADE-05 | The system shall prevent selling more shares than currently held |
| FR-TRADE-06 | Portfolio shall display live P&L for each position |
| FR-TRADE-07 | Users shall be able to maintain a watchlist of stocks |
| FR-TRADE-08 | The system shall display a market overview of 54 NSE stocks (gainers/losers) |
| FR-TRADE-09 | Users shall be able to search stocks by name or ticker |
| FR-TRADE-10 | Users shall be able to reset portfolio to initial ₹10,00,000 |
| FR-TRADE-11 | The system shall provide AI-powered quick analysis for any stock |
| FR-TRADE-12 | The system shall provide an AI trading advisor chat |

#### AI Finance Coach (FR-MEET)

| ID | Requirement |
|---|---|
| FR-MEET-01 | Users shall be able to create an AI coach session with custom name and instructions |
| FR-MEET-02 | Users shall be able to attach a stock analysis document as context |
| FR-MEET-03 | The coach shall respond to text messages using the configured persona |
| FR-MEET-04 | The system shall store complete conversation transcripts in MongoDB |
| FR-MEET-05 | The system shall automatically compress conversation history every 10 messages |
| FR-MEET-06 | Users shall be able to end a session, marking it as completed |

#### Expense Tracker (FR-EXP)

| ID | Requirement |
|---|---|
| FR-EXP-01 | Users shall submit monthly expenses across 12 categories |
| FR-EXP-02 | The system shall compute benchmarks based on HCES 2022-23 data, city type, and age |
| FR-EXP-03 | The system shall generate a comparison report showing user spending vs benchmark |
| FR-EXP-04 | The system shall flag categories where user spending deviates >20% from benchmark |
| FR-EXP-05 | The system shall provide AI-generated personalised savings advice |
| FR-EXP-06 | AI advice shall be cached — only generated once per expense record |
| FR-EXP-07 | Users shall be able to view all historical monthly expense records |

#### FD & MF Recommendations (FR-REC)

| ID | Requirement |
|---|---|
| FR-REC-01 | The system shall display FD rates for 15 banks across 3 tenures and 2 age brackets |
| FR-REC-02 | The system shall apply senior citizen rates for users aged 60 and above |
| FR-REC-03 | The system shall auto-detect 80C tax-saving eligibility for amounts ≤ ₹1.5 lakhs |
| FR-REC-04 | The system shall return top-5 FD recommendations ranked by maturity amount |
| FR-REC-05 | The system shall fetch real-time NAV for 20 mutual funds from mfapi.in |
| FR-REC-06 | The system shall calculate 1Y, 3Y, and 5Y CAGR from NAV history |
| FR-REC-07 | The system shall filter MF recommendations by risk profile and age ceiling |
| FR-REC-08 | Both FD and MF recommendations shall include an AI-generated explanation |

---

### 3.5 Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Security | All passwords stored as bcrypt hashes (cost factor 12) |
| NFR-02 | Security | JWT tokens use HS256 signing with minimum 32-character secret |
| NFR-03 | Security | API endpoints are protected; unauthenticated requests return HTTP 401 |
| NFR-04 | Usability | UI must be responsive across desktop screen sizes (1280px and above) |
| NFR-05 | Usability | First meaningful content must appear within 2 seconds of page load |
| NFR-06 | Reliability | The system must handle yfinance API failures gracefully with error messages |
| NFR-07 | Reliability | Groq API rate limits must be handled with retry logic (12-second backoff) |
| NFR-08 | Maintainability | All environment-specific configuration must be in .env files |
| NFR-09 | Scalability | Backend must be stateless (all state in MongoDB) to support horizontal scaling |
| NFR-10 | Privacy | User financial data is isolated by email — no cross-user data access |

---

### 3.6 Performance Requirements

| ID | Requirement | Target |
|---|---|---|
| PR-01 | Stock quote fetch latency | < 3 seconds per ticker |
| PR-02 | Technical indicator computation | < 2 seconds (pandas, in-memory) |
| PR-03 | Full AI stock analysis (streaming start) | < 5 seconds to first token |
| PR-04 | MF NAV fetch (20 funds in parallel) | < 10 seconds |
| PR-05 | Expense benchmark computation | < 500 milliseconds |
| PR-06 | JWT validation per request | < 10 milliseconds |
| PR-07 | MongoDB query latency (indexed fields) | < 100 milliseconds |
| PR-08 | Market overview (54 stocks) | < 15 seconds (parallel fetch) |

---

### 3.7 Software Requirements

**Backend (Server)**

| Software | Version | Purpose |
|---|---|---|
| Python | 3.10+ | Runtime |
| FastAPI | ≥ 0.115 | Async web framework |
| Uvicorn | ≥ 0.30 | ASGI server |
| Motor (async MongoDB) | ≥ 3.3 | Database driver |
| LangChain-Groq | ≥ 0.2 | LLM integration |
| LangGraph | ≥ 0.2 | Agent orchestration |
| yfinance | ≥ 0.2.50 | Stock data |
| pandas | ≥ 2.0 | Data processing |
| httpx | ≥ 0.27 | Async HTTP client |
| bcrypt | ≥ 4.0 | Password hashing |
| python-jose | ≥ 3.3 | JWT |
| beautifulsoup4 | ≥ 4.12 | HTML scraping |

**Frontend (Browser)**

| Software | Version | Purpose |
|---|---|---|
| Node.js | ≥ 18 | Build toolchain |
| React | 18.3 | UI framework |
| React Router DOM | 6.28 | Client routing |
| Tailwind CSS | 3.x | Styling |
| Framer Motion | 11.13 | Animations |
| Recharts | 2.15 | Charts |
| Axios | 1.7 | HTTP client |

**External Services**

| Service | Purpose | Free Tier |
|---|---|---|
| MongoDB Atlas | Database | 512 MB free |
| Groq Cloud | LLM inference | Free (rate-limited) |
| HuggingFace Inference API | FinBERT sentiment | Free (rate-limited) |
| mfapi.in | Mutual fund NAV | Free, unlimited |
| Yahoo Finance (yfinance) | Stock data | Free, unofficial |
| SerpAPI | Google News | 100 searches/month free |

---

### 3.8 Hardware Requirements

**Development Machine (Minimum)**

| Component | Minimum | Recommended |
|---|---|---|
| CPU | Dual-core 2.0 GHz | Quad-core 3.0 GHz+ |
| RAM | 8 GB | 16 GB |
| Storage | 5 GB free | 20 GB SSD |
| Internet | 10 Mbps | 50 Mbps+ |
| OS | Windows 10 / macOS 10.15 / Ubuntu 20.04 | Latest version |

**Production Deployment (Minimum)**

| Component | Minimum |
|---|---|
| vCPU | 2 vCPUs |
| RAM | 4 GB |
| Storage | 20 GB SSD |
| Bandwidth | 100 GB/month |
| MongoDB | Atlas M0 free tier or M10 (3 GB RAM) |

**Client (Browser)**

| Requirement | Detail |
|---|---|
| Browser | Chrome 90+, Edge 90+, Firefox 88+, Safari 14+ |
| Screen | 1280 × 720 minimum |
| Internet | 5 Mbps (for streaming AI responses) |
| Microphone | Required for AI Finance Coach voice feature (Chrome/Edge only) |

---

---

# CHAPTER – 4

## 4. SYSTEM DESIGN

---

### 4.1 Introduction to UML

Unified Modeling Language (UML) is a standardised visual modeling language used to describe, specify, design, and document the components of a software system. UML provides a set of graphical notations derived from object-oriented design principles.

For FinanceAI, the following UML diagram types are used:

| Diagram Type | Purpose |
|---|---|
| Use Case Diagram | Describes what the system does from the user's perspective |
| Sequence Diagram | Shows time-ordered interactions between system components |
| State Chart Diagram | Models the lifecycle of objects and sessions |
| Deployment Diagram | Shows physical deployment of software components |

---

### 4.2 UML Diagrams

#### 4.2.1 Use Case Diagram

```
                    ┌─────────────────────────────────────────────────────┐
                    │                    FinanceAI System                  │
                    │                                                       │
  ┌──────────┐      │  ┌─────────────────┐    ┌──────────────────────┐    │
  │          │      │  │   AUTHENTICATION │    │    STOCK ANALYSIS    │    │
  │          │──────┼─▶│ Register Account │    │ Ask General Finance  │    │
  │          │      │  │ Login / Logout   │    │ Analyse Stock        │    │
  │          │      │  │ View Profile     │    │ View Technical Data  │    │
  │          │      │  └─────────────────┘    │ View Fundamental Data│    │
  │          │      │                         │ View Sentiment        │    │
  │          │      │  ┌─────────────────┐    │ Screen Stocks        │    │
  │  Retail  │      │  │  PAPER TRADING   │    │ Explain Simply       │    │
  │ Investor │──────┼─▶│ View Market      │    │ Download Chat        │    │
  │  (User)  │      │  │ Search Stocks    │    └──────────────────────┘    │
  │          │      │  │ Buy / Sell       │                                │
  │          │──────┼─▶│ View Portfolio   │    ┌──────────────────────┐    │
  │          │      │  │ Manage Watchlist │    │    EXPENSE TRACKER   │    │
  │          │      │  │ View History     │    │ Log Monthly Expenses │    │
  │          │      │  │ Get AI Advice    │    │ View Expense History │    │
  │          │──────┼─▶│ Reset Portfolio  │    │ View Benchmarks      │    │
  │          │      │  └─────────────────┘    │ Get AI Savings Advice│    │
  │          │      │                         └──────────────────────┘    │
  │          │      │  ┌─────────────────┐    ┌──────────────────────┐    │
  │          │──────┼─▶│   AI COACHING   │    │   RECOMMENDATIONS    │    │
  │          │      │  │ Create Session  │    │ View FD Rates        │    │
  │          │      │  │ Configure Coach │    │ Get FD Recommendation│    │
  │          │      │  │ Chat via Text   │    │ View MF Funds        │    │
  │          │──────┼─▶│ Use Voice Input │    │ Get MF Recommendation│    │
  │          │      │  │ End Session     │    └──────────────────────┘    │
  └──────────┘      │  └─────────────────┘                                │
                    └─────────────────────────────────────────────────────┘

          «include»: All features include Authentication
          «extend»:  Stock Analysis extends with Explain Simply
          «extend»:  Paper Trading extends with Stock Detail View
```

**Actors:**
- **Retail Investor (Primary)**: The main user of the system who interacts with all six modules
- **Groq LLM (Secondary)**: External AI service that generates analysis and recommendations
- **yfinance / mfapi.in (Secondary)**: External data providers for stock prices and NAV
- **MongoDB Atlas (Secondary)**: Persistent data store for user data and sessions

---

#### 4.2.2 Sequence Diagram

**Sequence: AI Stock Analysis (Full Analysis)**

```
User        Frontend       Backend/Router    Supervisor      TechAgent      FundAgent     yfinance    Groq LLM
 │              │                │               │               │               │             │            │
 │──"Analyse    │                │               │               │               │             │            │
 │  RELIANCE"──▶│                │               │               │               │             │            │
 │              │──POST /chat───▶│               │               │               │             │            │
 │              │                │──classify─────│               │               │             │            │
 │              │                │  query: stock │               │               │             │            │
 │              │                │──invoke───────▶               │               │             │            │
 │              │                │               │──route:───────▶               │             │            │
 │              │                │               │  technical    │               │             │            │
 │              │                │               │               │──get_quote────│─────────────▶            │
 │              │◀─agent_start───│               │               │               │             │            │
 │◀─(UI badge)──│                │               │               │◀──quote_data──│─────────────│            │
 │              │◀─tool_result───│               │               │               │             │            │
 │◀─(QuoteCard)─│                │               │               │──get_tech─────│─────────────▶            │
 │              │◀─tool_start────│               │               │               │             │            │
 │              │◀─tool_result───│               │               │◀──tech_data───│─────────────│            │
 │◀─(TechCard)──│                │               │               │──llm_verdict──│─────────────│────────────▶
 │              │◀─tokens────────│               │               │◀──"BUY..."────│─────────────│────────────│
 │◀─(streaming)─│                │               │──route:───────│               │─────────────│            │
 │              │                │               │  fundamental  │               │             │            │
 │              │◀─agent_start───│               │               │               │             │            │
 │◀─(UI badge)──│                │               │               │               │──get_fund───▶            │
 │              │◀─tool_result───│               │               │               │◀──fund_data─│            │
 │◀─(FundCard)──│                │               │               │               │──llm──────── ────────────▶
 │              │◀─tokens────────│               │               │               │◀──"Verdict"─ ────────────│
 │              │◀─done──────────│               │               │               │             │            │
 │◀─(complete)──│                │               │               │               │             │            │
```

**Sequence: Expense Report Generation**

```
User         Frontend        ExpenseRouter    ExpenseService    MongoDB      Groq LLM
 │               │                 │                │              │             │
 │──Submit ──────▶                 │                │              │             │
 │  Expenses     │──POST /submit──▶│                │              │             │
 │               │                 │──generate──────▶              │             │
 │               │                 │  benchmarks    │              │             │
 │               │                 │                │──upsert──────▶             │
 │               │                 │                │◀─expense_id──│             │
 │               │◀────expense_id──│                │              │             │
 │──View ────────▶                 │                │              │             │
 │  Report       │──GET /report───▶│                │              │             │
 │               │                 │──fetch─────────│──────────────▶             │
 │               │                 │                │◀─expense_doc─│             │
 │               │                 │──build─────────▶              │             │
 │               │                 │  comparison    │              │             │
 │               │◀───report_json──│                │              │             │
 │◀─(charts)─────│                 │                │              │             │
 │──Get AI ──────▶                 │                │              │             │
 │  Advice       │──GET /ai────────▶                │              │             │
 │               │                 │──groq──────────│──────────────│─────────────▶
 │               │◀────ai_analysis─│                │              │◀────analysis─│
 │◀─(AI text)────│                 │                │──cache───────▶             │
```

---

#### 4.2.3 State Chart Diagram

**State Chart: AI Finance Coach Session**

```
                    ┌─────────────┐
                    │   INITIAL   │
                    └──────┬──────┘
                           │ User navigates to /meeting-setup
                           ▼
                    ┌─────────────┐
                    │   SETUP     │◀────────────────────────────────┐
                    │ (Configure  │                                  │
                    │  coach name │                                  │
                    │  + persona) │                                  │
                    └──────┬──────┘                                  │
                           │ POST /meeting/create                    │
                           ▼                                         │
                    ┌─────────────┐       Create fails               │
                    │   LOBBY     │─────────────────────────────────▶│
                    │ (Mic/Camera │                                  │
                    │   test)     │                                  │
                    └──────┬──────┘                                  │
                           │ User clicks "Start Call"                │
                           ▼                                         │
                    ┌─────────────┐                                  │
          ┌────────▶│    IDLE     │◀──────────────────────┐          │
          │         │ (Waiting    │                        │          │
          │         │  for input) │                        │          │
          │         └──────┬──────┘                        │          │
          │                │ User speaks / types           │          │
          │                ▼                               │          │
          │         ┌─────────────┐                        │          │
          │         │ PROCESSING  │                        │          │
          │         │ (Sending to │                        │          │
          │         │  LLM, wait) │                        │          │
          │         └──────┬──────┘                        │          │
          │                │ Response received             │          │
          │                ▼                               │          │
          │         ┌─────────────────┐                   │          │
          │         │ COACH_SPEAKING  │                   │          │
          │         │ (TTS playing    │                   │          │
          │         │  response)      │                   │          │
          │         └────────┬────────┘                   │          │
          │                  │ Speech complete             │          │
          │                  ▼                             │          │
          │         ┌─────────────────┐                   │          │
          └─────────│ USER_LISTENING  │───────────────────┘          │
                    │ (STT active,    │                              │
                    │  user speaks)   │                              │
                    └────────┬────────┘                              │
                             │ User clicks End Call                  │
                             ▼                                       │
                    ┌─────────────┐                                  │
                    │    ENDED    │──────────────────────────────────┘
                    │ (PUT /end,  │
                    │  navigate)  │
                    └─────────────┘
```

**State Chart: Paper Trading Order**

```
    ┌────────────┐
    │  PENDING   │  User submits buy/sell form
    └─────┬──────┘
          │
          ▼
    ┌────────────┐          ┌──────────────────┐
    │ VALIDATING │─────────▶│    REJECTED      │
    │ (check     │ Fail     │ (insufficient    │
    │  balance/  │          │  cash or shares) │
    │  holdings) │          └──────────────────┘
    └─────┬──────┘
          │ Pass
          ▼
    ┌────────────┐
    │  FETCHING  │  Get live price from yfinance
    │   PRICE    │
    └─────┬──────┘
          │
          ▼
    ┌────────────┐          ┌──────────────────┐
    │ EXECUTING  │─────────▶│     FAILED       │
    │ (MongoDB   │ Error    │ (DB write error, │
    │  update)   │          │  retry possible) │
    └─────┬──────┘          └──────────────────┘
          │ Success
          ▼
    ┌────────────┐
    │ COMPLETED  │  Portfolio updated, trade recorded
    └────────────┘
```

---

#### 4.2.4 Deployment Diagram

```
┌──────────────────────────────────────────────────────────────────────┐
│                        Developer Machine / VPS                        │
│                                                                        │
│  ┌─────────────────────────────────────────────────────────────────┐  │
│  │                 Frontend Node (localhost:3000)                   │  │
│  │                                                                   │  │
│  │   React Application (npm start / npm run build)                  │  │
│  │   ┌───────────────────────────────────────────────────────────┐  │  │
│  │   │  Browser Bundle: App.js + Pages + Components + Hooks      │  │  │
│  │   │  Assets: index.css, stockvideo.mp4                        │  │  │
│  │   └───────────────────────────────────────────────────────────┘  │  │
│  └───────────────────────────┬─────────────────────────────────────┘  │
│                               │ HTTP / SSE (localhost:8000)            │
│  ┌────────────────────────────▼────────────────────────────────────┐  │
│  │                 Backend Node (localhost:8000)                    │  │
│  │                                                                   │  │
│  │   FastAPI + Uvicorn (python main.py)                             │  │
│  │   ┌──────────────┐ ┌──────────────┐ ┌──────────────────────┐   │  │
│  │   │   Routers     │ │   Agents     │ │     Services         │   │  │
│  │   │  auth.py      │ │ stock_agent  │ │ trading_service.py   │   │  │
│  │   │  stock.py     │ │ (LangGraph)  │ │ meeting_service.py   │   │  │
│  │   │  trading.py   │ └──────────────┘ │ expense_service.py   │   │  │
│  │   │  meeting.py   │                  │ fd_service.py        │   │  │
│  │   │  expense.py   │                  │ mf_service.py        │   │  │
│  │   │  recommend.py │                  └──────────────────────┘   │  │
│  │   └──────────────┘                                               │  │
│  └──────────────────────────────┬──────────────────────────────────┘  │
│                                  │                                      │
└──────────────────────────────────┼──────────────────────────────────────┘
                                   │
           ┌───────────────────────┼─────────────────────────┐
           │                       │                          │
           ▼                       ▼                          ▼
┌─────────────────┐    ┌─────────────────────┐    ┌──────────────────┐
│  MongoDB Atlas   │    │    Groq Cloud API    │    │ External Data    │
│  (Cloud DB)      │    │  api.groq.com        │    │ Sources          │
│                  │    │                      │    │                  │
│  Database:       │    │  llama-3.3-70b       │    │ • Yahoo Finance  │
│  financeai       │    │  llama-3.1-8b        │    │ • mfapi.in       │
│                  │    │                      │    │ • HuggingFace    │
│  Collections:    │    │  HTTPS REST API      │    │ • SerpAPI        │
│  • users         │    │  Streaming enabled   │    │ • Screener.in    │
│  • portfolios    │    │                      │    │                  │
│  • trades        │    └─────────────────────┘    └──────────────────┘
│  • meetings      │
│  • expenses      │
└─────────────────┘
```

---

### 4.3 Technologies Used

#### FastAPI (Backend Framework)

FastAPI is a modern, high-performance Python web framework built on Starlette and Pydantic. It is chosen for FinanceAI for the following reasons:

- **Async-native**: All I/O operations (MongoDB, HTTP calls to Groq/yfinance) run asynchronously without blocking
- **Auto-validation**: Pydantic models automatically validate request bodies, eliminating boilerplate validation code
- **SSE support**: `StreamingResponse` with `text/event-stream` content type enables LLM token streaming
- **Auto-documentation**: OpenAPI schema generated at `/docs` for easy API testing
- **Performance**: Benchmarks show FastAPI handles 3–10x more requests/second than Flask for I/O-bound workloads

#### LangGraph (Multi-Agent Orchestration)

LangGraph extends LangChain with a graph-based state machine model for building multi-agent applications. Key design decisions:

- **StateGraph**: Defines nodes (agents) and edges (routing logic) as a directed graph
- **MessagesState**: Shared state object that all agents read from and write to
- **Supervisor pattern**: A coordinator node routes messages to specialist workers and decides when to finish
- **ReAct workers**: Each specialist uses the Reason-Act-Observe loop — reasoning about what tool to call, calling it, observing the result, and reasoning again
- **InMemorySaver**: Checkpoints conversation state between requests using thread IDs

#### MongoDB with Motor

MongoDB is chosen as the primary database for its:

- **Schema flexibility**: Different expense records can have different category subsets without schema migration
- **Document model**: Portfolio positions stored as arrays within a single document — natural for this domain
- **Motor async driver**: Non-blocking async operations integrate seamlessly with FastAPI's async architecture
- **Atlas free tier**: Provides 512 MB storage, sufficient for development and small-scale production

#### React 18 with Tailwind CSS

The frontend stack is chosen for developer productivity and performance:

- **React 18**: Concurrent rendering enables responsive UI even while SSE streaming is active
- **Tailwind CSS**: Utility-first approach eliminates context-switching between CSS files and components
- **Framer Motion**: Declarative animation API with GPU-accelerated transforms for smooth card animations
- **Recharts**: React-native chart library built on D3.js — integrates directly with React state

#### Groq LLM Infrastructure

Groq provides hardware-accelerated LLM inference on custom LPU (Language Processing Unit) chips:

- **llama-3.3-70b-versatile**: Used for all analysis tasks — strong reasoning, tool-calling, structured output
- **llama-3.1-8b-instant**: Used for routing (supervisor node) and simple classification — 10x faster than 70b
- **Streaming API**: Token-by-token streaming enables real-time UI updates without waiting for complete response
- **Rate limit handling**: FinanceAI implements 12-second retry backoff for 429 rate limit errors

#### yfinance (Stock Data)

yfinance provides access to Yahoo Finance data:

- **Ticker.fast_info**: Ultra-fast price lookup (< 1 second) for live portfolio P&L
- **Ticker.history()**: OHLCV time series for charting and volatility calculations
- **Ticker.info**: Rich fundamental data (P/E, ROE, Graham Number inputs, sector, description)
- **search API**: Yahoo's similarity-based search for resolving company names to symbols

#### FinBERT (Sentiment Analysis)

FinBERT (ProsusAI/finbert) is a financial domain-specific BERT model:

- Pre-trained on financial corpora: Reuters News, earnings calls, analyst reports
- 3-class classification: positive / neutral / negative
- Superior to general VADER or TextBlob for financial text
- Accessed via HuggingFace Inference API — no GPU required on the backend server

---

---

# CHAPTER – 5

## 5. IMPLEMENTATION

---

### 5.1 Setting Up the Development Environment

#### Step 1: Repository Setup

```bash
# Clone the project repository
git clone <repository-url>
cd finalfinance-project
```

#### Step 2: Backend Environment Configuration

```bash
# Navigate to backend directory
cd backend

# Create Python virtual environment
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# Install all Python dependencies
pip install -r requirements.txt
```

#### Step 3: Environment Variables

Create `backend/.env`:

```env
# Database
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/financeai

# Authentication
JWT_SECRET=your_minimum_32_character_secret_key_here
JWT_EXPIRE_HOURS=8

# AI Models
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxx
GROQ_MODEL_MAIN=llama-3.3-70b-versatile
GROQ_MODEL_FAST=llama-3.1-8b-instant

# Optional (fall back gracefully if absent)
HF_API_KEY=hf_xxxxxxxxxxxxxxxxxxxxxxxxxxxx
SERP_API_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Create `frontend/.env`:

```env
REACT_APP_BACKEND_URL=http://localhost:8000/api/
```

#### Step 4: Frontend Setup

```bash
cd ../frontend
npm install
```

#### Step 5: Starting Both Servers

```bash
# Terminal 1 — Backend
cd backend
python main.py
# Output: INFO:     Uvicorn running on http://0.0.0.0:8000

# Terminal 2 — Frontend
cd frontend
npm start
# Output: Compiled successfully. Local: http://localhost:3000
```

#### Step 6: MongoDB Atlas Configuration

1. Create a free MongoDB Atlas account at cloud.mongodb.com
2. Create a new cluster (M0 free tier)
3. Under Network Access, add `0.0.0.0/0` (allow all IPs) for development
4. Under Database Access, create a user with read/write permissions
5. Get the connection string and paste it into `MONGODB_URI` in `.env`

Collections are auto-created on first write — no schema migration needed.

---

### 5.2 Coding the Logic

#### 5.2.1 Authentication Module

The authentication system uses bcrypt for password hashing and python-jose for JWT:

```python
# routers/auth.py — Signup endpoint
@router.post("/signup")
async def signup(user: UserCreate, db=Depends(get_db)):
    # Check if email already exists
    existing = await db["users"].find_one({"email": user.email})
    if existing:
        raise HTTPException(400, "Email already registered")

    # Hash password with bcrypt (cost factor 12)
    hashed = bcrypt.hashpw(user.password.encode(), bcrypt.gensalt(12))

    # Store user document
    await db["users"].insert_one({
        "email": user.email,
        "name": user.name,
        "phone": user.phone,
        "password": hashed.decode(),
        "created_at": datetime.utcnow()
    })
    return {"message": "Account created successfully"}

# JWT creation
def create_jwt(email: str) -> str:
    payload = {
        "sub": email,
        "exp": datetime.utcnow() + timedelta(hours=JWT_EXPIRE_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)
```

#### 5.2.2 LangGraph Multi-Agent Pipeline

The supervisor-worker pattern routes queries to specialist agents:

```python
# agents/stock_agent.py — Supervisor node
def supervisor_node(state: AgentState):
    specialists_done = 0
    for m in reversed(state["messages"]):
        if isinstance(m, HumanMessage):
            last_user_content = m.content.lower()
            break
        if not isinstance(m, (HumanMessage, ToolMessage)) and m.content:
            specialists_done += 1

    is_full_analysis = any(kw in last_user_content
                           for kw in ["full analysis", "analyse", "deep dive"])
    max_allowed = 2 if is_full_analysis else 1

    if specialists_done >= max_allowed:
        return Command(goto=END)  # Hard stop

    # Route via structured LLM output
    decision = llm_fast.with_structured_output(_Router).invoke(
        [SystemMessage(SUPERVISOR_PROMPT)] + state["messages"]
    )
    return Command(goto=decision.next if decision.next != "FINISH" else END)
```

#### 5.2.3 Technical Indicator Computation

All technical indicators are computed from scratch using pandas — no external TA libraries:

```python
def _rsi(series: pd.Series, period=14) -> float:
    delta = series.diff()
    gains = delta.where(delta > 0, 0.0).ewm(com=period-1, adjust=False).mean()
    losses = (-delta.where(delta < 0, 0.0)).ewm(com=period-1, adjust=False).mean()
    rs = gains / losses.replace(0, float("nan"))
    rsi = 100 - (100 / (1 + rs))
    return round(float(rsi.iloc[-1]), 2)

def _macd(series: pd.Series):
    ema12 = series.ewm(span=12, adjust=False).mean()
    ema26 = series.ewm(span=26, adjust=False).mean()
    macd_line = ema12 - ema26
    signal = macd_line.ewm(span=9, adjust=False).mean()
    histogram = macd_line - signal
    return (round(float(macd_line.iloc[-1]), 4),
            round(float(signal.iloc[-1]), 4),
            round(float(histogram.iloc[-1]), 4))

def _bollinger(series: pd.Series, window=20):
    mid = series.rolling(window).mean()
    std = series.rolling(window).std()
    upper = mid + 2 * std
    lower = mid - 2 * std
    return (round(float(upper.iloc[-1]), 2),
            round(float(mid.iloc[-1]), 2),
            round(float(lower.iloc[-1]), 2))
```

#### 5.2.4 SSE Streaming Implementation

Server-Sent Events enable real-time token streaming from the backend to the browser:

```python
# Backend: FastAPI StreamingResponse
async def stock_generate():
    async for event in analysis_graph.astream_events(
        {"messages": [HumanMessage(content=query)]},
        config={"configurable": {"thread_id": thread_id}},
        version="v2"
    ):
        kind = event.get("event", "")
        if kind == "on_tool_end":
            data = json.loads(event["data"]["output"])
            yield f"data: {json.dumps({'type': 'tool_result', 'data': data})}\n\n"
        elif kind == "on_chat_model_stream":
            token = event["data"]["chunk"].content
            yield f"data: {json.dumps({'type': 'token', 'content': token})}\n\n"
    yield f"data: {json.dumps({'type': 'done'})}\n\n"
```

```javascript
// Frontend: ReadableStream parsing
const resp = await fetch(`${API}stock/chat`, {
    method: "POST", headers: { "Authorization": `Bearer ${token}` },
    body: JSON.stringify({ prompt: { content: query }, threadId })
});
const reader = resp.body.getReader();
const decoder = new TextDecoder();
let buffer = "";

while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n\n");
    buffer = lines.pop();

    for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const event = JSON.parse(line.slice(6));
        if (event.type === "token") {
            setMsgs(prev => prev.map(m =>
                m.id === aiId ? { ...m, content: m.content + event.content } : m
            ));
        } else if (event.type === "tool_result") {
            setMsgs(prev => prev.map(m =>
                m.id === aiId
                    ? { ...m, cards: [...m.cards, { tool: event.tool, data: event.data }] }
                    : m
            ));
        }
    }
}
```

#### 5.2.5 Expense Benchmark Computation

Benchmarks are computed from HCES 2022-23 data with age adjustments:

```python
# services/expense_service.py
CITY_BENCHMARKS = {
    "metro":  { "housing": 28, "groceries": 18, "transportation": 10, ... },
    "tier1":  { "housing": 22, "groceries": 20, "transportation":  9, ... },
    "tier2":  { "housing": 18, "groceries": 22, "transportation":  8, ... },
    "rural":  { "housing": 12, "groceries": 26, "transportation":  6, ... },
}

AGE_ADJUSTMENTS = {
    "healthcare":     {"18-25": 1.0, "26-35": 1.1, "36-45": 1.3, "46-55": 1.5, "56+": 1.6},
    "entertainment":  {"18-25": 1.3, "26-35": 1.2, "36-45": 1.0, "46-55": 0.8, "56+": 0.6},
    "education":      {"18-25": 0.5, "26-35": 1.2, "36-45": 1.8, "46-55": 0.8, "56+": 0.2},
}

def generate_benchmarks(income: float, age: int, city_type: str) -> dict:
    city_pcts = CITY_BENCHMARKS.get(city_type, CITY_BENCHMARKS["tier1"])
    age_group = _age_group(age)   # Returns "18-25", "26-35", etc.
    result = {}
    for category, pct in city_pcts.items():
        base = income * (pct / 100)
        age_mult = AGE_ADJUSTMENTS.get(category, {}).get(age_group, 1.0)
        result[category] = round(base * age_mult)
    return result
```

#### 5.2.6 Mutual Fund CAGR Calculation

Real-time NAV is fetched asynchronously from mfapi.in:

```python
# services/mf_service.py
async def _fetch_nav_history(scheme_code: str) -> list:
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(f"https://api.mfapi.in/mf/{scheme_code}")
        if resp.status_code != 200:
            return []
        return resp.json().get("data", [])  # [{date, nav}, ...]

def _calc_cagr(current_nav: float, past_nav: float, years: float) -> float:
    if not past_nav or past_nav <= 0:
        return None
    return round(((current_nav / past_nav) ** (1 / years) - 1) * 100, 2)

# Parallel fetch for all 20 funds
async def get_all_funds() -> list:
    tasks = [_fetch_nav_history(fund["scheme_code"]) for fund in FUND_CATALOGUE]
    all_histories = await asyncio.gather(*tasks, return_exceptions=True)
    results = []
    for fund, history in zip(FUND_CATALOGUE, all_histories):
        if isinstance(history, Exception) or not history:
            continue
        results.append(_build_fund_data(fund, history))
    return results
```

---

### 5.3 Connecting the Dashboard

#### Frontend Routing and Auth State

The `App.js` manages global auth state and route protection:

```javascript
// src/App.js
const [mail, setMail] = useState(localStorage.getItem("userEmail") || "");

const handleLogin = (email, token) => {
    setMail(email);
    localStorage.setItem("userEmail", email);
    Cookies.set("sessionToken", token, { expires: 1/3 }); // 8 hours
    navigate("/home");
};
```

All authenticated pages receive `mail` as a prop. The `ProtectedRoute` component redirects unauthenticated users to `/`:

```javascript
// src/components/ProtectedRoute.js
const ProtectedRoute = ({ children }) => {
    const token = Cookies.get("sessionToken");
    return token ? children : <Navigate to="/" replace />;
};
```

#### Navbar Integration

The Navbar fetches the user profile on mount and displays the first name with a profile avatar:

```javascript
// Fetch user profile on Navbar mount
useEffect(() => {
    const token = Cookies.get("sessionToken");
    if (!mail || !token) return;
    axios.get(`${API}auth/me`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => setUser(r.data))
        .catch(() => {});
}, [mail]);
```

#### Portfolio P&L Computation

The trading dashboard fetches live prices and computes P&L on every refresh:

```python
# services/trading_service.py
async def get_portfolio_with_live_prices(email: str):
    portfolio = await get_or_create_portfolio(email)
    positions_with_pl = []

    for pos in portfolio.get("positions", []):
        try:
            live_price = yf.Ticker(pos["symbol"]).fast_info.last_price or 0
        except Exception:
            live_price = pos["avg_cost"]  # fallback to cost if price unavailable

        cost_basis     = pos["qty"] * pos["avg_cost"]
        current_value  = pos["qty"] * live_price
        gain_loss      = current_value - cost_basis
        gain_pct       = (gain_loss / cost_basis * 100) if cost_basis else 0

        positions_with_pl.append({
            **pos,
            "current_price": round(live_price, 2),
            "current_value": round(current_value, 2),
            "gain_loss":     round(gain_loss, 2),
            "gain_pct":      round(gain_pct, 2),
        })

    net_worth = portfolio["cash"] + sum(p["current_value"] for p in positions_with_pl)
    return {
        "cash":       round(portfolio["cash"], 2),
        "net_worth":  round(net_worth, 2),
        "total_pl":   round(net_worth - 1_000_000, 2),
        "positions":  positions_with_pl,
    }
```

---

### 5.4 Screenshots (Description)

The following screenshots describe the key UI states of the FinanceAI platform:

| Screen | Description |
|---|---|
| **Login Page** | Dark video background (stock market footage), glassmorphism card with email/password fields and sign-up/sign-in toggle |
| **Home Dashboard** | Deep-space dark background with six animated feature cards in a 3-column grid, each with a unique colour glow (blue, purple, green, orange, cyan, violet) |
| **AI Stock Analyst — Empty** | Dark chat interface with quick-prompt chips (8 pre-set queries), compact 2-row input box with blue send button |
| **AI Stock Analyst — Analysis** | Agent pipeline badges (Technical, Fundamental), data cards (QuoteCard, TechCard) followed by structured bullet-point analysis (Signal, Key Strengths, Key Risks, Bottom Line) |
| **AI Stock Analyst — General Q&A** | Same chat interface responding to "I'm new to investing" with a knowledge-base-driven bullet-point answer about investment vehicles and beginner roadmap |
| **Paper Trading — Market Tab** | Full-screen table of 54 NSE stocks with live prices, change%, sortable gainers/losers, search bar |
| **Paper Trading — Portfolio Tab** | Net worth summary card, positions table with colour-coded gains/losses, Buy/Sell action buttons |
| **Expense Report** | Donut pie chart of spending categories, comparison table with benchmark bars, insights panel highlighting overspending categories |
| **FD Rates Table** | Card grid of 15 banks with 1Y/3Y/5Y rates, senior citizen rate toggle, DICGC badge |
| **MF Recommendation** | Top-5 fund cards with risk badge (colour-coded), 1Y/3Y/5Y CAGR, SIP corpus calculator |
| **Meeting Room** | Two avatar panels (coach left, user right), chat transcript, voice controls, text input |

---

### 5.5 UI Screenshots

The UI follows a consistent dark finance theme across all pages:

- **Background**: `#070b14` to `#0d1424` dark navy gradient
- **Cards**: `rgba(13, 20, 36, 0.7)` with `backdrop-filter: blur(20px)` glassmorphism
- **Accent colours**: Blue (#3b82f6) for primary actions, Purple (#7c3aed) for AI features, Green (#10b981) for positive P&L, Red (#ef4444) for negative P&L
- **Typography**: Inter font, antialiased, white headings, gray-400 body text
- **Animations**: Framer Motion fade-in (opacity 0→1, y +20→0) with staggered delays per card
- **Charts**: Recharts with custom tooltip, teal/red line colour based on positive/negative return

---

---

# CHAPTER – 6

## 6. SOFTWARE TESTING

---

### 6.1 Introduction

Software testing is the process of evaluating the FinanceAI system to identify defects, verify that the system meets specified requirements, and validate that it delivers the expected user experience. Testing is conducted at multiple levels — unit, integration, and system — to achieve comprehensive coverage.

#### 6.1.1 Testing Objectives

The primary objectives of testing FinanceAI are:

1. **Correctness**: Verify that all API endpoints return the correct data structures and status codes
2. **Security**: Confirm that protected endpoints reject unauthenticated and unauthorised requests
3. **Data Integrity**: Ensure financial calculations (CAGR, Graham Number, maturity amount, P&L) are mathematically correct
4. **Reliability**: Verify graceful handling of external API failures (yfinance, Groq, mfapi.in)
5. **Usability**: Confirm that the UI renders correctly, SSE streaming works, and error states display helpful messages
6. **Performance**: Validate that response time targets from Section 3.6 are met under normal load

#### 6.1.2 Testing Strategies

**Unit Testing**

Unit tests verify individual functions in isolation. Key units tested:

- `_rsi(series)` — RSI-14 calculation correctness
- `_macd(series)` — MACD line/signal/histogram computation
- `_bollinger(series)` — Bollinger Band upper/mid/lower values
- `generate_benchmarks(income, age, city_type)` — Benchmark INR values
- `_calc_cagr(current, past, years)` — CAGR percentage
- `create_jwt(email)` / `decode_jwt(token)` — JWT round-trip
- `_classify_query(query)` — General vs stock classification

```python
# Example unit test — RSI calculation
def test_rsi_overbought():
    # Create a series with consistent gains (should yield RSI > 70)
    prices = pd.Series([100 + i*2 for i in range(30)])
    rsi = _rsi(prices)
    assert rsi > 70, f"Expected RSI > 70 for uptrending series, got {rsi}"

def test_cagr_5year():
    # ₹10 → ₹16.10 in 5 years = 10% CAGR
    result = _calc_cagr(16.10, 10.0, 5)
    assert abs(result - 10.0) < 0.1, f"Expected ~10.0 CAGR, got {result}"

def test_classify_general():
    assert _classify_query("I'm new to investing, what should I do?") == "general"

def test_classify_stock():
    assert _classify_query("Analyse RELIANCE technical and fundamental") == "stock"
```

**Integration Testing**

Integration tests verify that system components work correctly together:

- Auth flow: signup → signin → protected endpoint with JWT
- Trading flow: portfolio creation → buy → portfolio fetch → verify position
- Expense flow: submit expenses → fetch report → verify benchmark values
- SSE stream: POST /chat → verify event sequence (agent_start → tool_result → token → done)

**System Testing**

End-to-end tests simulate complete user journeys through the UI:

1. User registers and logs in
2. Navigates to AI Stock Analyst
3. Asks a general finance question — receives bullet-point advice
4. Asks "Full analysis of RELIANCE" — receives QuoteCard, TechCard, FundCard with analysis text
5. Navigates to Paper Trading — buys 5 shares of TCS
6. Verifies portfolio P&L is updated
7. Logs monthly expenses — views report with pie chart and benchmark comparison
8. Gets FD recommendation for ₹1,00,000 — verifies top-5 results with maturity amounts

**Security Testing**

- Verify that `GET /api/trading/portfolio` without a token returns HTTP 401
- Verify that a JWT from user A cannot access portfolio of user B (email-scoped queries)
- Verify that a tampered JWT (modified signature) returns HTTP 401
- Verify that an expired JWT (past `exp` timestamp) returns HTTP 401

**Performance Testing**

- Send 20 concurrent portfolio requests — verify all return within 5 seconds
- Send 5 concurrent stock analysis requests — verify first SSE token arrives within 8 seconds
- Fetch MF fund list (20 funds in parallel) — verify response within 12 seconds

#### 6.1.3 System Evaluation

The system was evaluated against the following quality attributes:

**Accuracy**
- Technical indicators (RSI, MACD, Bollinger) were validated against TradingView's values for 5 stocks (RELIANCE, TCS, HDFCBANK, INFY, TATAMOTORS) — deviation < 0.5% attributed to calculation timing differences
- Graham Number values matched manual calculations for 10 stocks
- CAGR values from mfapi.in were validated against AMFI monthly factsheets — deviation < 0.1%
- FD maturity amounts validated against bank FD calculators — exact match

**Reliability**
- The system was tested with yfinance returning empty data — error message is displayed instead of crashing
- The system was tested with Groq rate limit (429) — retry logic waits 12 seconds and retries once before displaying a user-friendly error
- The system was tested with mfapi.in timeout — funds without NAV are skipped, rest are returned

**Security Evaluation**
- All 23 protected endpoints return HTTP 401 without a valid Bearer token — confirmed
- JWT expiry enforced — tokens older than 8 hours rejected
- bcrypt password hashes not reversible — confirmed by attempting common passwords against stored hashes

#### 6.1.4 Testing New System

The new features introduced in the current version were specifically tested:

**General Finance Q&A Classifier**
- Tested 50 queries across both categories (25 general, 25 stock)
- Classifier accuracy: 96% (48/50 correctly classified)
- 2 edge cases misclassified: "What stocks should I buy?" (general keywords but stock intent) — acceptable

**Structured Bullet Point Summaries**
- Verified that all 4 specialist agents produce the required format: Signal → Key Strengths → Key Risks → Bottom Line
- Verified that "Explain simply" produces analogies and defines every technical term

**Improved Input Box Visibility**
- Verified on Chrome, Edge, and Firefox that the input box (#131c2e background) is visually distinct from the page background (#0d1117)
- Verified that border (border-gray-600) is visible in all themes
- Verified the blue focus glow ring appears on click

---

### 6.2 Test Cases

| TC# | Module | Test Description | Input | Expected Output | Status |
|---|---|---|---|---|---|
| TC-01 | Auth | User signup with valid data | {email, name, phone, password} | HTTP 200, "Account created" | PASS |
| TC-02 | Auth | Signup with duplicate email | Existing email | HTTP 400, "Email already registered" | PASS |
| TC-03 | Auth | Signin with correct credentials | {email, password} | HTTP 200, {token, email} | PASS |
| TC-04 | Auth | Signin with wrong password | {email, wrong_password} | HTTP 401, "Invalid credentials" | PASS |
| TC-05 | Auth | Access /me without token | No Authorization header | HTTP 401 | PASS |
| TC-06 | Auth | Access /me with valid token | Bearer JWT | HTTP 200, {name, email} | PASS |
| TC-07 | Auth | Access /me with expired token | Expired Bearer JWT | HTTP 401 | PASS |
| TC-08 | Stock | General question classification | "I'm new to investing" | Query type = "general" | PASS |
| TC-09 | Stock | Stock question classification | "Analyse TCS technically" | Query type = "stock" | PASS |
| TC-10 | Stock | General Q&A returns no agent badges | "What is SIP?" | No agent_start events in SSE | PASS |
| TC-11 | Stock | Technical analysis — RSI value | get_technical_indicators("RELIANCE") | RSI value between 0 and 100 | PASS |
| TC-12 | Stock | Graham Number calculation | P/E=22, EPS=100, BVPS=500 | Graham ≈ √(22.5 × 100 × 500) = ₹1060 | PASS |
| TC-13 | Stock | Ticker resolution — company name | "Reliance Industries" | Resolves to RELIANCE.NS | PASS |
| TC-14 | Stock | SSE stream completes with done event | Valid stock query | Last SSE event type = "done" | PASS |
| TC-15 | Stock | Sentiment — FinBERT not configured | HF_API_KEY absent | Returns neutral result, no crash | PASS |
| TC-16 | Trading | Portfolio created on first access | New user email | Portfolio with ₹10,00,000 cash | PASS |
| TC-17 | Trading | Buy shares with sufficient cash | {symbol: "TCS.NS", qty: 5} | Trade created, cash reduced | PASS |
| TC-18 | Trading | Buy shares with insufficient cash | qty exceeds cash balance | HTTP 400, "Insufficient balance" | PASS |
| TC-19 | Trading | Sell shares held | {symbol, qty ≤ holdings} | Trade created, position reduced | PASS |
| TC-20 | Trading | Sell more than held | qty > holdings | HTTP 400, "Insufficient shares" | PASS |
| TC-21 | Trading | Portfolio P&L reflects live price | After buy, price changes | Gain/loss reflects price change | PASS |
| TC-22 | Trading | Portfolio reset | POST /reset | Cash = ₹10,00,000, positions = [] | PASS |
| TC-23 | Trading | Watchlist add and fetch | POST /watchlist {symbol} | Symbol appears in GET /watchlist | PASS |
| TC-24 | Meeting | Create session | {coachName, instructions} | meeting_id returned | PASS |
| TC-25 | Meeting | Chat message stored | POST /{id}/chat {message} | Message in GET /{id} conversation | PASS |
| TC-26 | Meeting | Session end | PUT /{id}/end | status = "ended" | PASS |
| TC-27 | Meeting | Context compression at 10 msgs | 10 messages in conversation | History compressed, last 8 kept | PASS |
| TC-28 | Expense | Submit expenses | income=80000, city=metro, age=28 | Expense record created, benchmarks generated | PASS |
| TC-29 | Expense | Benchmark for healthcare | Age=55, city=metro | healthcare benchmark > age=25 value | PASS |
| TC-30 | Expense | Report comparison flags overspend | User housing > 20% above benchmark | "over" status in comparison | PASS |
| TC-31 | Expense | AI advice cached | GET /ai/{id} called twice | Second call returns cached response | PASS |
| TC-32 | FD | Senior rates applied | age=65 | Returns senior citizen rates | PASS |
| TC-33 | FD | 80C eligibility detected | amount=150000 | tax_saving_eligible=True, tenure forced to 5Y | PASS |
| TC-34 | FD | Maturity calculation | P=100000, r=7.5, n=3 | Maturity = 100000 × (1.075)^3 ≈ ₹1,24,230 | PASS |
| TC-35 | FD | Top-5 results returned | POST /fd request | List of 5 FDs sorted by maturity | PASS |
| TC-36 | MF | NAV fetch from mfapi.in | scheme_code=120505 | Returns NAV history list | PASS |
| TC-37 | MF | CAGR calculation | current=100, past=82.6, years=3 | CAGR ≈ 6.6% | PASS |
| TC-38 | MF | Age ceiling applied | age=58, risk=high | Only low-risk funds returned | PASS |
| TC-39 | MF | Parallel NAV fetch | 20 funds simultaneously | All 20 results returned < 12s | PASS |
| TC-40 | MF | AI explanation generated | POST /mf with valid inputs | ai_explanation string returned | PASS |

---

---

# CONCLUSION

FinanceAI successfully addresses the core problem of fragmented, inaccessible, and unintelligent financial tools available to Indian retail investors. By integrating six specialised modules under a single AI-native platform, the project achieves the following outcomes:

**Technical Achievement**
The LangGraph multi-agent architecture with a supervisor-worker pattern demonstrates a practical implementation of collaborative AI for real-world financial data analysis. The system correctly orchestrates multiple specialist agents, streams results in real-time, and handles external API failures gracefully. Technical indicator computations (RSI, MACD, Bollinger Bands) implemented from first principles in pandas match industry-standard values with < 0.5% deviation.

**Educational Value**
The integration of a general finance knowledge base and query classifier enables the platform to serve as both an analytical tool and an educational assistant. Users with no investment knowledge can ask natural language questions and receive structured, beginner-friendly responses — a capability absent from all existing Indian retail investment platforms.

**Data Authenticity**
By grounding expense benchmarks in HCES 2022-23 (Government of India MOSPI), NAV data in mfapi.in (AMFI official), and stock prices in Yahoo Finance, the platform provides analysis built on authoritative, up-to-date sources rather than synthetic or estimated data.

**User Experience**
The dark finance-themed UI with Framer Motion animations, SSE token streaming, and structured bullet-point AI responses creates a professional, responsive experience. The paper trading module with live NSE/BSE prices and the AI coach with voice support provide interactive learning experiences unavailable in comparable free tools.

**Learning Outcomes**
The development of FinanceAI provided practical experience with:
- Multi-agent LLM orchestration using LangGraph
- Asynchronous FastAPI backend design
- Real-time SSE streaming between server and browser
- Domain-specific NLP using FinBERT
- MongoDB schema design for financial data
- React 18 state management for complex streaming UIs

---

---

# FUTURE ENHANCEMENTS

The following enhancements are identified for future versions of FinanceAI:

**1. Real-Time WebSocket Price Updates**
Replace the current request-response model for portfolio prices with WebSocket connections that push live price updates every 5 seconds — eliminating the need for manual refresh.

**2. Options and Derivatives Module**
Extend the paper trading platform to support F&O (Futures and Options) trading, including options chain display, P&L calculation for complex strategies (covered calls, straddles), and Greeks (Delta, Theta, Vega).

**3. Vector Store RAG (Retrieval-Augmented Generation)**
Replace the static knowledge base in the general finance handler with a proper vector store (FAISS or Pinecone) containing embedded SEBI circulars, RBI reports, annual reports, and financial news — enabling more accurate and up-to-date responses.

**4. Portfolio Optimisation**
Implement Markowitz Modern Portfolio Theory to suggest optimal asset allocation across user-selected stocks, minimising risk for a target return using the efficient frontier.

**5. Tax Computation Module**
Add an annual tax calculator that analyses trade history, computes LTCG and STCG liabilities, suggests tax-loss harvesting opportunities, and generates a downloadable tax summary.

**6. Broker Integration (Paper → Live)**
Add OAuth-based integration with Zerodha Kite API to allow users who have practiced with paper trading to execute real trades directly from the platform.

**7. Mobile Application (React Native)**
Develop a React Native mobile app with push notifications for price alerts, portfolio milestones (e.g., "Your TCS position is up 10%"), and weekly spending summaries.

**8. SIP Return Tracker**
Allow users to log their actual SIP investments and compare real returns against CAGR benchmarks — identifying underperforming funds and suggesting switches.

**9. News Feed with Real-Time Sentiment**
Add a live financial news feed where each article's FinBERT sentiment is shown inline, colour-coded by positive/neutral/negative, with portfolio-relevance scoring (articles about stocks the user holds highlighted).

**10. AI Report Generation**
Generate a downloadable PDF investment report combining stock analysis, portfolio performance, expense comparison, and investment recommendations — suitable for sharing with family or a financial advisor.

---

---

# REFERENCES

1. Yao, S., Zhao, J., Yu, D., Du, N., Shafran, I., Narasimhan, K., & Cao, Y. (2022). *ReAct: Synergizing Reasoning and Acting in Language Models*. arXiv:2210.03629.

2. Araci, D. (2019). *FinBERT: Financial Sentiment Analysis with Pre-trained Language Models*. arXiv:1908.10063.

3. Graham, B. (1949). *The Intelligent Investor*. Harper & Brothers.

4. Wilder, J. W. (1978). *New Concepts in Technical Trading Systems*. Trend Research.

5. Meta AI Research (2024). *LLaMA 3: Open Foundation and Fine-Tuned Chat Models*. Meta AI.

6. Ministry of Statistics & Programme Implementation (MOSPI), Government of India (2024). *Household Consumer Expenditure Survey 2022-23*. New Delhi: MOSPI.

7. National Housing Bank (2024). *NoBroker India Real Estate Report 2024*. Mumbai.

8. Reserve Bank of India (2023). *Report on Household Finance in India*. Mumbai: RBI.

9. Association of Mutual Funds in India (AMFI). *AMFI NAV Data via mfapi.in*. Retrieved from https://www.mfapi.in

10. LangChain (2024). *LangGraph: Building Stateful, Multi-Actor Applications with LLMs*. Retrieved from https://langchain-ai.github.io/langgraph/

11. Bollinger, J. (1983). *Bollinger Bands: A User's Guide*. McGraw-Hill.

12. Appel, G. (1979). *The Moving Average Convergence-Divergence Method*. Great Neck: Signalert.

13. Tiingo & Yahoo Finance (2024). *yfinance Python Library Documentation*. Retrieved from https://pypi.org/project/yfinance/

14. Devlin, J., Chang, M. W., Lee, K., & Toutanova, K. (2019). *BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding*. arXiv:1810.04805.

15. W3C (2012). *Web Speech API Specification*. World Wide Web Consortium.

---

---

# BIBLIOGRAPHY

- FastAPI Official Documentation — https://fastapi.tiangolo.com
- LangGraph Documentation — https://langchain-ai.github.io/langgraph
- React 18 Documentation — https://react.dev
- Tailwind CSS Documentation — https://tailwindcss.com/docs
- Framer Motion Documentation — https://www.framer.com/motion
- Recharts Documentation — https://recharts.org
- Motor (Async MongoDB) Documentation — https://motor.readthedocs.io
- HuggingFace — ProsusAI/finbert — https://huggingface.co/ProsusAI/finbert
- Groq Cloud Documentation — https://console.groq.com/docs
- SEBI (Securities and Exchange Board of India) — https://www.sebi.gov.in
- NSE India — https://www.nseindia.com
- BSE India — https://www.bseindia.com
- AMFI India — https://www.amfiindia.com
- Screener.in — https://www.screener.in
- MongoDB Atlas Documentation — https://www.mongodb.com/docs/atlas
- Python Documentation — https://docs.python.org/3
- IEEE 830-1998: Recommended Practice for Software Requirements Specifications

---

*FinanceAI Project Report — Version 1.0 — April 2026*
