"""
trading.py — Paper Trading REST API
=====================================
GET  /api/trading/portfolio          — portfolio with live P&L
POST /api/trading/buy                — buy shares
POST /api/trading/sell               — sell shares
GET  /api/trading/history            — trade history
GET  /api/trading/quote?symbol=      — live quote for any stock
GET  /api/trading/search?q=          — search NSE/BSE stocks
GET  /api/trading/watchlist          — watchlist with live prices
POST /api/trading/watchlist          — add to watchlist
DELETE /api/trading/watchlist/{sym}  — remove from watchlist
POST /api/trading/reset              — reset portfolio to ₹10,00,000
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from routers.auth import get_current_user
from models.portfolio import BuyRequest, SellRequest, WatchlistAddRequest
from services import trading_service

router = APIRouter()


@router.get("/portfolio")
async def get_portfolio(email: str = Depends(get_current_user)):
    try:
        return await trading_service.get_portfolio_with_live_prices(email)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/buy")
async def buy(body: BuyRequest, email: str = Depends(get_current_user)):
    try:
        return await trading_service.execute_buy(email, body.symbol, body.qty)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/sell")
async def sell(body: SellRequest, email: str = Depends(get_current_user)):
    try:
        return await trading_service.execute_sell(email, body.symbol, body.qty)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/history")
async def trade_history(email: str = Depends(get_current_user)):
    try:
        return await trading_service.get_trade_history(email)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/quote")
async def quote(symbol: str, _: str = Depends(get_current_user)):
    try:
        return trading_service.get_live_quote(symbol)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/search")
async def search(q: str, _: str = Depends(get_current_user)):
    return trading_service.search_stocks(q)


@router.get("/watchlist")
async def get_watchlist(email: str = Depends(get_current_user)):
    try:
        return await trading_service.get_watchlist_with_prices(email)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/watchlist")
async def add_watchlist(body: WatchlistAddRequest, email: str = Depends(get_current_user)):
    try:
        resolved = await trading_service.add_to_watchlist(email, body.symbol)
        return {"message": "Added to watchlist", "symbol": resolved}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/watchlist/{symbol}")
async def remove_watchlist(symbol: str, email: str = Depends(get_current_user)):
    try:
        await trading_service.remove_from_watchlist(email, symbol)
        return {"message": "Removed from watchlist"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/reset")
async def reset_portfolio(email: str = Depends(get_current_user)):
    try:
        await trading_service.reset_portfolio(email)
        return {"message": "Portfolio reset to ₹10,00,000"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── Market overview ───────────────────────────────────────────────────────────

@router.get("/market/overview")
async def market_overview(_: str = Depends(get_current_user)):
    try:
        return await trading_service.get_market_overview()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── Stock detail + chart ──────────────────────────────────────────────────────

@router.get("/stock/{symbol}/details")
async def stock_details(symbol: str, period: str = "3M", _: str = Depends(get_current_user)):
    try:
        return trading_service.get_stock_details(symbol, period)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/stock/{symbol}/ai")
async def stock_ai_analysis(symbol: str, _: str = Depends(get_current_user)):
    try:
        details = trading_service.get_stock_details(symbol, "1M")
        result  = trading_service.get_ai_stock_analysis(
            symbol       = details["symbol"],
            name         = details["name"],
            price        = details["price"],
            change_pct   = details["change_pct"],
            pe           = details.get("pe_ratio"),
            beta         = details.get("beta"),
            sector       = details.get("sector"),
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── AI recommendation ─────────────────────────────────────────────────────────

@router.get("/ai/recommend")
async def ai_recommend(email: str = Depends(get_current_user)):
    try:
        return await trading_service.get_ai_recommendation(email)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


class AdvisorRequest(BaseModel):
    budget:          str = ""
    expected_return: str = ""
    risk:            str = ""
    question:        str = ""


@router.post("/ai/advisor")
async def ai_advisor(body: AdvisorRequest, email: str = Depends(get_current_user)):
    try:
        result = await trading_service.get_ai_advisor_response(
            email           = email,
            budget          = body.budget,
            expected_return = body.expected_return,
            risk            = body.risk,
            question        = body.question,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
