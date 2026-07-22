from pydantic import BaseModel
from typing import Optional


class CreateMeetingRequest(BaseModel):
    coachName:       str
    instructions:    str
    documentContext: Optional[str] = None


class ChatRequest(BaseModel):
    message: str


class MeetingCreatedResponse(BaseModel):
    meetingId:    str
    coachName:    str
    instructions: str


class ChatResponse(BaseModel):
    response:           str
    conversationLength: int
