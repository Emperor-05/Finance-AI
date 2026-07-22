"""
recommendations.py — FD & Mutual Fund recommendation endpoints
==============================================================
Routes:
  GET  /api/recommend/fd/rates          — all FD rates table
  POST /api/recommend/fd                — personalised FD recommendation + AI
  GET  /api/recommend/mf/funds          — live NAV for all 20 funds
  POST /api/recommend/mf                — personalised MF recommendation + AI
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from routers.auth import get_current_user
import services.fd_service as fd_svc
import services.mf_service as mf_svc

router = APIRouter()


# ── Request models ────────────────────────────────────────────────────────────

class FDRequest(BaseModel):
    age:          int
    amount:       float
    tenure_years: int = 3   # 1 / 3 / 5


class MFRequest(BaseModel):
    age:            int
    risk:           str     # low / moderate / high
    monthly_sip:    float
    horizon_years:  int = 5


# ── FD endpoints ──────────────────────────────────────────────────────────────

@router.get("/fd/rates")
async def fd_rates(user=Depends(get_current_user)):
    """Return live FD rate catalogue (all banks, all tenures)."""
    return {"rates": fd_svc.get_all_rates(), "as_of": "April 2026"}


@router.post("/fd")
async def fd_recommend(req: FDRequest, user=Depends(get_current_user)):
    """Return top-5 FD recommendations + AI explanation for the user's profile."""
    if req.age < 1 or req.age > 120:
        raise HTTPException(400, "Invalid age")
    if req.amount < 1000:
        raise HTTPException(400, "Amount must be at least ₹1,000")
    if req.tenure_years < 1:
        raise HTTPException(400, "Tenure must be at least 1 year")

    rec_data = fd_svc.recommend_fds(req.age, req.amount, req.tenure_years)
    ai_text  = await fd_svc.get_ai_explanation(rec_data)

    return {**rec_data, "ai_explanation": ai_text}


# ── MF endpoints ──────────────────────────────────────────────────────────────

@router.get("/mf/funds")
async def mf_funds(user=Depends(get_current_user)):
    """Fetch real-time NAV + CAGR for all 20 curated mutual funds from mfapi.in."""
    funds = await mf_svc.get_all_funds()
    if not funds:
        raise HTTPException(503, "Unable to fetch fund data. Try again in a moment.")
    return {"funds": funds, "count": len(funds)}


@router.post("/mf")
async def mf_recommend(req: MFRequest, user=Depends(get_current_user)):
    """Return top-5 MF recommendations + AI explanation."""
    if req.age < 18:
        raise HTTPException(400, "Age must be 18 or above")
    if req.monthly_sip < 100:
        raise HTTPException(400, "Minimum SIP is ₹100")
    if req.horizon_years < 1:
        raise HTTPException(400, "Horizon must be at least 1 year")
    if req.risk not in {"low", "moderate", "high"}:
        raise HTTPException(400, "Risk must be low, moderate, or high")

    all_funds = await mf_svc.get_all_funds()
    if not all_funds:
        raise HTTPException(503, "Unable to fetch fund data. Try again in a moment.")

    rec_data = mf_svc.recommend_funds(all_funds, req.age, req.risk, req.monthly_sip, req.horizon_years)
    ai_text  = await mf_svc.get_ai_explanation(rec_data)

    return {**rec_data, "ai_explanation": ai_text}
