"""
expense.py — Expense Tracker REST API
POST /api/expense/submit        — save/update this month's expenses
GET  /api/expense/history       — monthly history for user
GET  /api/expense/report/{id}   — charts + comparison data for a record
GET  /api/expense/ai/{id}       — AI analysis (cached after first call)
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from routers.auth import get_current_user
from services import expense_service

router = APIRouter()


class ExpenseRequest(BaseModel):
    income:         float
    age:            int
    city_type:      str
    groceries:      float = 0
    eating_out:     float = 0
    housing:        float = 0
    transportation: float = 0
    healthcare:     float = 0
    education:      float = 0
    entertainment:  float = 0
    personal_care:  float = 0
    clothing:       float = 0
    emi_loans:      float = 0
    savings:        float = 0
    others:         float = 0


@router.post("/submit")
async def submit(body: ExpenseRequest, email: str = Depends(get_current_user)):
    try:
        expense_id = await expense_service.save_expense(email, body.dict())
        return {"id": expense_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/history")
async def history(email: str = Depends(get_current_user)):
    try:
        return await expense_service.get_history(email)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/report/{expense_id}")
async def report(expense_id: str, email: str = Depends(get_current_user)):
    try:
        return await expense_service.get_report(expense_id, email)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/ai/{expense_id}")
async def ai_analysis(expense_id: str, email: str = Depends(get_current_user)):
    try:
        text = await expense_service.get_ai_analysis(expense_id, email)
        return {"analysis": text}
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
