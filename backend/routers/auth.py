"""
auth.py — bcrypt + JWT authentication (no Firebase)
====================================================
POST /api/auth/signup  — register with email + password
POST /api/auth/signin  — verify password → return JWT
GET  /api/auth/me      — return user profile
"""

import bcrypt
from datetime import datetime, timedelta, timezone
from typing import Optional

from jose import jwt, JWTError
from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from database import get_db
from models.user import UserCreate, SigninRequest, UserOut
from config import JWT_SECRET, JWT_ALGO, JWT_EXPIRE_HOURS

router   = APIRouter()
security = HTTPBearer(auto_error=False)

JWT_EXPIRE = JWT_EXPIRE_HOURS


def create_jwt(email: str) -> str:
    payload = {
        "sub": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRE),
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


def decode_jwt(token: str) -> Optional[str]:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
        return payload.get("sub")
    except JWTError:
        return None


async def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(security),
):
    if not creds:
        raise HTTPException(status_code=401, detail="Not authenticated")
    email = decode_jwt(creds.credentials)
    if not email:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return email


# ── Routes ─────────────────────────────────────────────────────────────────────

@router.post("/signup")
async def signup(body: UserCreate):
    if not body.password:
        raise HTTPException(status_code=400, detail="Password is required")
    try:
        db       = get_db()
        existing = await db.users.find_one({"email": body.email})
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")
        hashed = bcrypt.hashpw(body.password.encode(), bcrypt.gensalt()).decode()
        doc = {
            "email":     body.email,
            "name":      body.name,
            "phone":     body.phone,
            "profile":   body.profile,
            "password":  hashed,
            "count":     0,
            "createdAt": datetime.now(timezone.utc),
        }
        await db.users.insert_one(doc)
        return {"message": "User registered"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")


@router.post("/signin")
async def signin(body: SigninRequest):
    try:
        db   = get_db()
        user = await db.users.find_one({"email": body.email})
        if not user:
            raise HTTPException(status_code=401, detail="Invalid email or password")
        if not bcrypt.checkpw(body.password.encode(), user["password"].encode()):
            raise HTTPException(status_code=401, detail="Invalid email or password")
        token = create_jwt(body.email)
        return {"token": token, "email": body.email}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")


@router.get("/me", response_model=UserOut)
async def me(email: str = Depends(get_current_user)):
    db   = get_db()
    user = await db.users.find_one({"email": email}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user
