"""Grafo del metamodello (DB-05): relazioni dirette e analisi d'impatto con WITH RECURSIVE.

Le viste `nodi` e `archi` (migrazione 005) ricavano le relazioni dai campi dell'inventario e rispettano la RLS
per organizzazione. Ogni arco ha un verso naturale («l'applicazione usa la tecnologia», «l'infrastruttura ospita
l'applicazione»); per l'impatto conta invece chi dipende da chi, che per alcune relazioni è il verso opposto.
L'attraversamento è codice deterministico: il modello AI non decide quali nodi sono coinvolti.
"""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

SALTI_MASSIMI = 6
# relazioni in cui il nodo di arrivo dipende da quello di partenza (negli altri casi dipende chi parte)
DIPENDE_L_ARRIVO = ("ospita", "supporta")

_DIPENDENZE = f"""
    SELECT CASE WHEN relazione IN {DIPENDE_L_ARRIVO} THEN a_tipo ELSE da_tipo END AS dip_tipo,
           CASE WHEN relazione IN {DIPENDE_L_ARRIVO} THEN a_id ELSE da_id END AS dip_id,
           CASE WHEN relazione IN {DIPENDE_L_ARRIVO} THEN da_tipo ELSE a_tipo END AS su_tipo,
           CASE WHEN relazione IN {DIPENDE_L_ARRIVO} THEN da_id ELSE a_id END AS su_id,
           relazione
      FROM archi"""


async def nodo(db: AsyncSession, tipo: str, id_: int) -> dict | None:
    r = (await db.execute(text("SELECT tipo, id, etichetta FROM nodi WHERE tipo = :t AND id = :i"),
                          {"t": tipo, "i": id_})).mappings().first()
    return dict(r) if r else None


async def cerca_nodi(db: AsyncSession, q: str = "", tipo: str | None = None, limite: int = 50) -> list[dict]:
    righe = await db.execute(text("""
        SELECT tipo, id, etichetta FROM nodi
         WHERE (:q = '' OR etichetta ILIKE '%' || :q || '%') AND (CAST(:t AS text) IS NULL OR tipo = :t)
         ORDER BY tipo, lower(etichetta) LIMIT :n"""), {"q": q.strip(), "t": tipo, "n": limite})
    return [dict(r) for r in righe.mappings()]


async def relazioni(db: AsyncSession, tipo: str, id_: int) -> list[dict]:
    righe = await db.execute(text("""
        SELECT a.relazione, 'uscente' AS verso, n.tipo, n.id, n.etichetta
          FROM archi a JOIN nodi n ON n.tipo = a.a_tipo AND n.id = a.a_id
         WHERE a.da_tipo = :t AND a.da_id = :i
        UNION ALL
        SELECT a.relazione, 'entrante', n.tipo, n.id, n.etichetta
          FROM archi a JOIN nodi n ON n.tipo = a.da_tipo AND n.id = a.da_id
         WHERE a.a_tipo = :t AND a.a_id = :i
         ORDER BY 2, 1, 5"""), {"t": tipo, "i": id_})
    return [{"relazione": r["relazione"], "verso": r["verso"],
             "nodo": {"tipo": r["tipo"], "id": r["id"], "etichetta": r["etichetta"]}} for r in righe.mappings()]


async def attraversa(db: AsyncSession, tipo: str, id_: int, salti: int = 3, direzione: str = "impatto") -> list[dict]:
    """impatto: chi dipende dal nodo, anche indirettamente; dipendenze: da che cosa dipende il nodo.
    Ogni nodo compare una volta, alla distanza minima; il percorso non torna su nodi già visitati."""
    salti = max(1, min(salti, SALTI_MASSIMI))
    da, a = ("su", "dip") if direzione == "impatto" else ("dip", "su")
    righe = await db.execute(text(f"""
        WITH RECURSIVE d AS ({_DIPENDENZE}),
        g(tipo, id, distanza, via, percorso) AS (
            SELECT CAST(:t AS text), CAST(:i AS integer), 0, CAST(NULL AS text), ARRAY[CAST(:t AS text) || ':' || :i]
            UNION ALL
            SELECT d.{a}_tipo, d.{a}_id, g.distanza + 1, d.relazione, g.percorso || (d.{a}_tipo || ':' || d.{a}_id)
              FROM g JOIN d ON d.{da}_tipo = g.tipo AND d.{da}_id = g.id
             WHERE g.distanza < :s AND NOT (d.{a}_tipo || ':' || d.{a}_id) = ANY (g.percorso)
        ),
        minimi AS (
            SELECT DISTINCT ON (tipo, id) tipo, id, distanza, via, percorso FROM g WHERE distanza > 0
             ORDER BY tipo, id, distanza, percorso
        )
        SELECT m.tipo, m.id, n.etichetta, m.distanza, m.via,
               ARRAY(SELECT coalesce(nn.etichetta, p) FROM unnest(m.percorso) WITH ORDINALITY AS u(p, k)
                       LEFT JOIN nodi nn ON nn.tipo || ':' || nn.id = u.p ORDER BY k) AS percorso
          FROM minimi m JOIN nodi n ON n.tipo = m.tipo AND n.id = m.id
         ORDER BY m.distanza, m.tipo, lower(n.etichetta)"""), {"t": tipo, "i": id_, "s": salti})
    return [dict(r) for r in righe.mappings()]


async def non_risolti(db: AsyncSession) -> list[dict]:
    righe = await db.execute(text("""
        SELECT r.da_tipo, r.da_id, n.etichetta, r.campo, r.nome
          FROM riferimenti_non_risolti r JOIN nodi n ON n.tipo = r.da_tipo AND n.id = r.da_id
         ORDER BY r.da_tipo, lower(n.etichetta), r.campo, r.nome"""))
    return [{"da": {"tipo": r["da_tipo"], "id": r["da_id"], "etichetta": r["etichetta"]}, "campo": r["campo"],
             "nome": r["nome"]} for r in righe.mappings()]


async def elenco_archi(db: AsyncSession, limite: int = 600) -> tuple[list[dict], int]:
    """Tutte le relazioni dirette con le etichette dei due nodi (per il contesto della chat), più il totale.
    Rispetta la RLS come le viste su cui si appoggia."""
    righe = await db.execute(text("""
        SELECT nd.tipo AS da_tipo, nd.etichetta AS da, a.relazione, na.tipo AS a_tipo, na.etichetta AS a
          FROM archi a
          JOIN nodi nd ON nd.tipo = a.da_tipo AND nd.id = a.da_id
          JOIN nodi na ON na.tipo = a.a_tipo AND na.id = a.a_id
         ORDER BY nd.tipo, lower(nd.etichetta), a.relazione, lower(na.etichetta) LIMIT :n"""), {"n": limite})
    totale = (await db.execute(text("SELECT count(*) FROM archi"))).scalar_one()
    return [dict(r) for r in righe.mappings()], int(totale)
