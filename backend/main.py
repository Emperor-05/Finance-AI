"""
FinanceAI — FastAPI Backend
============================
Single Python backend (replaces Node.js + Python split).
Port: 8000
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import config  # noqa: F401 — loads .env and exposes all constants at startup
from routers import auth, stock_analysis, meeting, trading, expense, recommendations

app = FastAPI(
    title="FinanceAI API",
    description="Agentic AI finance platform for Indian markets",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)

app.include_router(auth.router,           prefix="/api/auth",    tags=["Auth"])
app.include_router(stock_analysis.router, prefix="/api/stock",   tags=["Stock Analysis"])
app.include_router(meeting.router,        prefix="/api/meeting",  tags=["Meeting"])
app.include_router(trading.router,        prefix="/api/trading",  tags=["Trading"])
app.include_router(expense.router,          prefix="/api/expense",    tags=["Expense"])
app.include_router(recommendations.router, prefix="/api/recommend",  tags=["Recommendations"])


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "FinanceAI API"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
