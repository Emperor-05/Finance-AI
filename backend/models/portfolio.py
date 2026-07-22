"""
models/portfolio.py — Pydantic schemas for Paper Trading API
"""

from pydantic import BaseModel, Field
from typing import List, Literal, Optional
from datetime import datetime


class BuyRequest(BaseModel):
    symbol: str = Field(..., description="Company name or ticker (e.g. 'Reliance' or 'RELIANCE.NS')")
    qty: int    = Field(..., gt=0)


class SellRequest(BaseModel):
    symbol: str = Field(..., description="Ticker symbol (e.g. 'RELIANCE.NS')")
    qty: int    = Field(..., gt=0)


class WatchlistAddRequest(BaseModel):
    symbol: str


class TradeOut(BaseModel):
    symbol:    str
    name:      str
    action:    Literal["buy", "sell"]
    qty:       int
    price:     float
    total:     float
    cash_remaining: float


class PositionOut(BaseModel):
    symbol:        str
    name:          str
    qty:           int
    avg_cost:      float
    current_price: float
    change:        float
    change_pct:    float
    invested:      float
    current_value: float
    gain:          float
    gain_pct:      float


class PortfolioOut(BaseModel):
    cash:           float
    net_worth:      float
    total_invested: float
    total_value:    float
    total_gain:     float
    total_gain_pct: float
    positions:      List[PositionOut]
    created_at:     datetime


class QuoteOut(BaseModel):
    symbol:     str
    name:       str
    price:      float
    change:     float
    change_pct: float
    currency:   str


class SearchResult(BaseModel):
    symbol:   str
    name:     str
    exchange: str
