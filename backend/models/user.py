from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


class UserCreate(BaseModel):
    email:    EmailStr
    name:     Optional[str] = None
    phone:    Optional[str] = None
    password: Optional[str] = None
    profile:  Optional[str] = None


class SigninRequest(BaseModel):
    email:    str
    password: str


class UserOut(BaseModel):
    email:     str
    name:      Optional[str] = None
    profile:   Optional[str] = None
    count:     int = 0
    createdAt: Optional[datetime] = None
