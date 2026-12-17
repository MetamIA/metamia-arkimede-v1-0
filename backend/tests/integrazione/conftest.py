import asyncio

import httpx
import pytest
from sqlalchemy import text


def _db_raggiungibile() -> bool:
    from app.database import engine

    async def prova():
        async with engine.connect() as c:
            await c.execute(text("select 1"))
    try:
        asyncio.run(prova())
        return True
    except Exception:
        return False
    finally:
        asyncio.run(engine.dispose())


DB_OK = _db_raggiungibile()


@pytest.fixture
async def client():
    if not DB_OK:
        pytest.skip("database non raggiungibile (DATABASE_URL)")
    from app.main import app

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as c:
        yield c
