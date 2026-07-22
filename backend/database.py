from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.server_api import ServerApi
from config import MONGODB_URI, MONGODB_DB

_client: AsyncIOMotorClient | None = None


def get_client() -> AsyncIOMotorClient:
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(MONGODB_URI, server_api=ServerApi("1"))
    return _client


def get_db():
    return get_client()[MONGODB_DB]
