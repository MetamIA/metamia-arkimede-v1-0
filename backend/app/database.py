"""Motore e sessioni del database.

DATABASE_URL è un URL PostgreSQL standard (postgresql+asyncpg://utente:password@host:porta/db): in Docker punta al
contenitore «db», per un PostgreSQL gestito (DB-06) basta cambiarlo e impostare DATABASE_SSL (require | verify-full).
Il backend si collega con il ruolo applicativo, soggetto alla RLS; migrazioni e seed girano a parte, con il ruolo
proprietario (servizio «preparazione» del compose, app/sicurezza/iniziale.py).
"""
import ssl

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Session

from app.config import get_settings
from app.sicurezza import rls

settings = get_settings()


def argomenti_connessione(modo: str | None) -> dict:
    """TLS verso il database: nessuno (Docker locale), «require» (cifrato) o «verify-full» (cifrato e certificato verificato)."""
    if not modo or modo == "disable":
        return {}
    if modo == "require":
        contesto = ssl.create_default_context()
        contesto.check_hostname = False
        contesto.verify_mode = ssl.CERT_NONE
        return {"ssl": contesto}
    if modo == "verify-full":
        return {"ssl": ssl.create_default_context(cafile=settings.database_ssl_ca or None)}
    raise ValueError(f"DATABASE_SSL non valido: {modo} (disable | require | verify-full)")


engine = create_async_engine(
    settings.database_url, echo=False, pool_pre_ping=True,
    pool_size=settings.database_pool, max_overflow=settings.database_pool,
    connect_args=argomenti_connessione(settings.database_ssl),
)


class SessioneApp(Session):
    """Sessione sincrona sotto le AsyncSession dell'app: porta l'identità della richiesta in ogni transazione."""


rls.registra(SessioneApp)
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, sync_session_class=SessioneApp, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()
