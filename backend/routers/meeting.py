"""
meeting.py — HTTP layer for AI Coach meeting endpoints.
All business logic lives in services/meeting_service.py.

POST /api/meeting/create          — create a meeting session
POST /api/meeting/{id}/chat       — send message, get AI response
PUT  /api/meeting/{id}/end        — end meeting
GET  /api/meeting/{id}            — fetch meeting data
"""

from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Depends

from database import get_db
from routers.auth import get_current_user
from models.meeting import (
    CreateMeetingRequest, ChatRequest,
    MeetingCreatedResponse, ChatResponse,
)
from services.meeting_service import (
    build_system_prompt, build_lc_messages,
    maybe_compress, get_llm,
    get_meeting_or_404, parse_object_id,
)

router = APIRouter()


@router.post("/create", response_model=MeetingCreatedResponse)
async def create_meeting(body: CreateMeetingRequest, email: str = Depends(get_current_user)):
    if not body.coachName.strip() or not body.instructions.strip():
        raise HTTPException(status_code=400, detail="coachName and instructions are required")

    persona = build_system_prompt(
        body.coachName.strip(),
        body.instructions.strip(),
        body.documentContext or "",
    )
    doc = {
        "email":        email,
        "coachName":    body.coachName.strip(),
        "instructions": body.instructions.strip(),
        "conversation": [{"role": "system", "content": persona}],
        "status":       "created",
        "createdAt":    datetime.now(timezone.utc),
    }
    db     = get_db()
    result = await db.meetings.insert_one(doc)

    return MeetingCreatedResponse(
        meetingId=str(result.inserted_id),
        coachName=body.coachName.strip(),
        instructions=body.instructions.strip(),
    )


@router.post("/{meeting_id}/chat", response_model=ChatResponse)
async def chat(meeting_id: str, body: ChatRequest, _: str = Depends(get_current_user)):
    if not body.message:
        raise HTTPException(status_code=400, detail="message is required")

    db = get_db()
    try:
        meeting = await get_meeting_or_404(db, meeting_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))

    conversation = meeting["conversation"]
    conversation.append({"role": "user", "content": body.message})

    # Compress old exchanges into a rolling summary if threshold reached
    conversation = await maybe_compress(conversation)

    # Build LLM context and get response
    ai_reply = get_llm().invoke(build_lc_messages(conversation)).content

    conversation.append({"role": "assistant", "content": ai_reply})
    await db.meetings.update_one(
        {"_id": parse_object_id(meeting_id)},
        {"$set": {"conversation": conversation, "status": "active"}},
    )

    return ChatResponse(response=ai_reply, conversationLength=len(conversation))


@router.put("/{meeting_id}/end")
async def end_meeting(meeting_id: str, _: str = Depends(get_current_user)):
    db = get_db()
    try:
        result = await db.meetings.update_one(
            {"_id": parse_object_id(meeting_id)},
            {"$set": {"status": "ended", "endedAt": datetime.now(timezone.utc)}},
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Meeting not found")

    return {"status": "ended", "meetingId": meeting_id}


@router.get("/{meeting_id}")
async def get_meeting(meeting_id: str, _: str = Depends(get_current_user)):
    db = get_db()
    try:
        meeting = await get_meeting_or_404(db, meeting_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))

    meeting["_id"] = str(meeting["_id"])
    return meeting
