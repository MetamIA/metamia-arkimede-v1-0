"""Row Level Security (DB-04): il ruolo applicativo vede e scrive solo l'inventario della propria organizzazione,
anche attraverso le viste del grafo (DB-05)."""
import pytest
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import get_settings
from app.database import SessioneApp, engine
from app.sicurezza.auth import UTENTE, Utente

RUOLO, PASSWORD = "arkimede_app", "rls-prova"
ORA = "2026-12-17T00:00:00.000Z"


@pytest.fixture
async def fabbrica(client):  # noqa: ARG001 - client salta il test se il database non risponde
    async with engine.begin() as c:  # come fa la preparazione del compose
        await c.execute(text(f"alter role {RUOLO} login password '{PASSWORD}'"))
    motore = create_async_engine(make_url(get_settings().database_url).set(username=RUOLO, password=PASSWORD))
    yield async_sessionmaker(motore, class_=AsyncSession, sync_session_class=SessioneApp)
    await motore.dispose()
    async with engine.begin() as c:
        await c.execute(text("delete from applications where organizzazione = 'rls-altra'"))


async def _esegui(fabbrica, org: str | None, sql: str, commit: bool = False):
    gettone = UTENTE.set(Utente(id="u", organizzazione=org) if org is not None else None)
    try:
        async with fabbrica() as s:
            r = (await s.execute(text(sql))).scalar()
            if commit:
                await s.commit()
            return r
    finally:
        UTENTE.reset(gettone)


async def test_ogni_organizzazione_vede_solo_i_suoi_dati(fabbrica):
    assert await _esegui(fabbrica, None, "select count(*) from applications") == 0
    assert await _esegui(fabbrica, "rls-altra", "select count(*) from applications") == 0
    assert await _esegui(fabbrica, "metamia", "select count(*) from applications") > 0
    assert await _esegui(fabbrica, "metamia", "select count(*) from archi") > 0
    for vista in ("nodi", "archi", "riferimenti_non_risolti"):
        assert await _esegui(fabbrica, "rls-altra", f"select count(*) from {vista}") == 0, vista


async def test_le_righe_nuove_vanno_all_organizzazione_dell_utente(fabbrica):
    await _esegui(fabbrica, "rls-altra", "insert into applications (alias, name, created_at, updated_at) "
                  f"values ('rls-app', 'App di prova', '{ORA}', '{ORA}') returning id", commit=True)
    assert await _esegui(fabbrica, "rls-altra", "select organizzazione from applications where alias = 'rls-app'") == "rls-altra"
    assert await _esegui(fabbrica, "metamia", "select count(*) from applications where alias = 'rls-app'") == 0
    with pytest.raises(Exception, match="row-level security"):
        await _esegui(fabbrica, "rls-altra", "insert into applications (alias, name, created_at, updated_at, organizzazione) "
                      f"values ('x', 'x', '{ORA}', '{ORA}', 'metamia') returning id")
    # modificare o cancellare i dati di un'altra organizzazione non tocca nulla
    assert await _esegui(fabbrica, "rls-altra", "with x as (delete from applications where organizzazione = 'metamia' "
                         "returning 1) select count(*) from x") == 0


async def test_il_ruolo_applicativo_non_cambia_lo_schema_ne_i_registri(fabbrica):
    with pytest.raises(Exception, match="permission denied"):
        await _esegui(fabbrica, "metamia", "create table intrusa (x int)")
    with pytest.raises(Exception, match="permission denied"):
        await _esegui(fabbrica, "metamia", "delete from audit_log returning 1")
