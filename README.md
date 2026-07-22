# 🚀 FinanceAI

FinanceAI is a comprehensive, AI-powered personal finance platform tailored specifically for the Indian investment ecosystem. It democratizes access to high-quality financial analysis, investment guidance, and spending insights by automating complex research and analysis using generative AI and multi-agent workflows.

## 🛠️ Technology Stack
*   **Frontend:** React 18, Tailwind CSS, Framer Motion, Recharts
*   **Backend:** Python 3.10+, FastAPI, Uvicorn, Motor (async MongoDB)
*   **AI & Orchestration:** LangGraph, Groq LLM (llama-3.3-70b-versatile, llama-3.1-8b-instant)
*   **Data Sources:** yfinance (live market data), mfapi.in (mutual fund NAV), HuggingFace Inference API (FinBERT)
*   **Database & State:** MongoDB Atlas
*   **Authentication:** JWT (JSON Web Tokens) with bcrypt password hashing

---

## ✨ Key Features

*   **AI Stock Analyst:** A LangGraph multi-agent pipeline featuring Technical, Fundamental, Sentiment, and Screener specialist agents that analyze NSE/BSE stocks in real time. AI responses are streamed token-by-token via Server-Sent Events (SSE).
*   **AI Finance Coach:** A voice and text-enabled coaching session powered by Groq LLM. Users can configure a personalized persona, while the system automatically compresses conversation history to maintain context limits efficiently.
*   **Paper Trading Platform:** A risk-free trading environment providing ₹10,00,000 in virtual capital, real-time NSE/BSE prices, portfolio P&L tracking, and an integrated AI trading advisor.
*   **Intelligent Expense Tracker:** Logs monthly expenses across 12 categories and provides AI-generated savings advice. Spending is dynamically compared against city-tier and age-adjusted benchmarks derived from the Government of India's HCES 2022-23 data.
*   **Smart FD & MF Recommender:** Curates Fixed Deposit rates from 15 banks, automatically applying senior citizen rates and detecting 80C tax-saving eligibility. Fetches real-time NAV data for mutual funds (via AMFI API) to calculate historical CAGR, filtered dynamically by user risk profile and age ceilings.

---

## 🏗️ System Architecture

FinanceAI operates on a decoupled architecture optimized for real-time AI interactions:
*   The **React** frontend communicates with a highly concurrent, asynchronous **FastAPI** backend via REST and SSE. 
*   The backend utilizes a **LangGraph supervisor node** to dynamically route user queries to the appropriate ReAct specialist agents, preventing unnecessary LLM token usage. 
*   External API integrations include yfinance for market data, FinBERT for domain-specific sentiment analysis, and Groq for ultra-low latency LLM inference. 
*   All state management, including encrypted user profiles, JWT sessions, and trading portfolios, is persisted securely in **MongoDB Atlas**.

---

## 🚀 Local Development Setup

### Prerequisites
*   Node.js (v18 or higher)
*   Python (v3.10 or higher)
*   MongoDB Atlas Cluster (Free Tier)
*   API Keys: Groq Cloud, HuggingFace (optional for FinBERT), SerpAPI (optional)

### 1. Clone the Repository
```bash
git clone [https://github.com/Emperor-05/Finance-AI.git](https://github.com/Emperor-05/Finance-AI.git)
cd Finance-AI
