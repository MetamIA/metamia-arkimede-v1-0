"""Assistenti AI di ARKimede: Enterprise Architect (chat), Solution Architect (infrastruttura e context diagram)
ed estrazione da documenti.

Porta di src/app/api/{chat,solution-architect,solution-architect/application,parse-document}. L'originale
chiamava Groq (LLaMA 3.3) e Gemini dagli AI SDK; qui ogni chiamata passa dal client unico (app.ai.llm, OpenAI),
che traccia costi e tetto di spesa. I prompt sono file versionati in app/ai/prompt.

Cosa cambia rispetto all'originale, di proposito:
- i messaggi dell'utente passano dal guardrail (regole e classificatore) prima del modello;
- la chat accetta solo i ruoli «user» e «assistant» (l'originale inoltrava qualunque ruolo, anche «system»);
- la sintesi delle farm classifica on-premise, cloud e ibride da `Hosting`, fornitore, nome e località, come le card
  della mappa (l'originale leggeva `cloudType`, che non esiste: tutte risultavano on-premise);
- il contesto della chat contiene tutte le applicazioni e le relazioni del grafo (chi usa, ospita, supporta chi),
  così il modello risponde anche alle domande sulle dipendenze;
- il documento da analizzare è racchiuso fra delimitatori e dichiarato come dato, e le modifiche proposte
  sono ripulite (tipi e azioni ammessi) prima di arrivare all'utente;
- se il fornitore AI non risponde, le risposte lo dicono invece di restare vuote.
"""
import json as _json
import logging
import re
from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.datastructures import UploadFile

from app.ai import guardrail
from app.ai.llm import LLMNonDisponibile, llm
from app.ai.prompt import carica_prompt
from app.comune import json
from app.database import get_db
from app.js import arrotonda, stringify
from app.models import Application, Farm, Infrastructure, Machine, Technology
from app.routers.excel import CAMPI_METAMODELLO, DIREZIONI, LETTURA_SCRITTURA, TIPI_INTERAZIONE
from app.services.grafo import elenco_archi
from app.sicurezza.limiti import LIMITE_AGENTI, limiter

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["assistenti"])

TIPI_COMPONENTE = ["Server", "VM", "DB", "Container", "Client", "LB", "Firewall"]
LAYER = ["FE", "BE", "DATA"]
NON_CONFIGURATO = ("OPENAI_API_KEY not configured: set FORNITORE_AI=openai and OPENAI_API_KEY in backend/.env "
                   "(see INSTALLA-WINDOWS.txt)")
NON_DISPONIBILE = ("L'assistente AI non è disponibile in questo momento (il fornitore non risponde o il credito è "
                   "esaurito). Riprova più tardi o controlla la configurazione.")
LIMITE_DOCUMENTO = 5 * 1024 * 1024


async def _nomi_applicazioni(db: AsyncSession) -> list[str]:
    return ["Client", *(await db.execute(select(Application.name).order_by(Application.id))).scalars().all()]


def _cronologia(storia: Any) -> str:
    if not isinstance(storia, list) or not storia:
        return ""
    righe = []
    for m in storia:
        m = m if isinstance(m, dict) else {}
        chi = "UTENTE" if m.get("role") == "user" else "ASSISTANT"
        contenuto = m.get("content")
        righe.append(f"{chi}: {'undefined' if contenuto is None else contenuto}")
    return "\n\nCRONOLOGIA CONVERSAZIONE:\n" + "\n".join(righe) + "\n"


def _json_risposta(testo: str) -> dict | None:
    """Come l'originale: tolti i blocchi ```json, il primo oggetto { … } del testo (None se manca)."""
    pulito = re.sub(r"```\s*", "", re.sub(r"```json\s*", "", testo.strip()))
    m = re.search(r"\{[\s\S]*\}", pulito)
    if not m:
        return None
    return _json.loads(m.group(0))


async def _messaggio_bloccato(testo: str) -> str | None:
    esito = await guardrail.controlla(testo)
    return None if esito.consentito else guardrail.RIFIUTO


# ------------------------------------------------------------------ Solution Architect

async def _analisi(request: Request, db: AsyncSession, contesto_diagramma: bool):
    corpo = await request.json()
    if corpo is None:
        raise TypeError("Cannot destructure property 'prompt' of null")
    corpo = corpo if isinstance(corpo, dict) else {}
    richiesta = corpo.get("prompt")
    chiave_attuali = "currentInteractions" if contesto_diagramma else "currentComponents"
    chiave_esito = "interactions" if contesto_diagramma else "components"
    attuali = corpo.get(chiave_attuali)
    if not richiesta or not isinstance(richiesta, str):
        return json({"error": "Invalid prompt format"}, 400)
    if not llm().disponibile():
        return json({"error": NON_CONFIGURATO}, 500)

    extra: dict[str, Any] = {}
    if contesto_diagramma:
        applicazioni = await _nomi_applicazioni(db)
        extra = {"availableApps": applicazioni}

    def riserva(descrizione: str, domande: list | None = None) -> JSONResponse:
        r: dict[str, Any] = {"complete": False, "description": descrizione, chiave_esito: attuali or []}
        if contesto_diagramma:
            return json(r | extra)
        return json(r | {"missingFields": [], "questions": domande if domande is not None else []})

    rifiuto = await _messaggio_bloccato(richiesta)
    if rifiuto:
        return riserva(rifiuto)

    elenco_attuali = ""
    if isinstance(attuali, list) and attuali:
        titolo = "INTERAZIONI GIÀ DEFINITE" if contesto_diagramma else "COMPONENTI GIÀ DEFINITI"
        elenco_attuali = f"\n\n{titolo}:\n" + stringify(attuali, 2)
    if contesto_diagramma:
        prompt = carica_prompt("context_diagram", applicazioni=", ".join(applicazioni),
                               tipi=", ".join(TIPI_INTERAZIONE), direzioni=", ".join(DIREZIONI),
                               lettura_scrittura=", ".join(LETTURA_SCRITTURA),
                               cronologia=_cronologia(corpo.get("conversationHistory")), interazioni=elenco_attuali,
                               richiesta=richiesta)
    else:
        prompt = carica_prompt("solution_architect", campi=", ".join(CAMPI_METAMODELLO), tipi=", ".join(TIPI_COMPONENTE),
                               layer=", ".join(LAYER), cronologia=_cronologia(corpo.get("conversationHistory")),
                               componenti=elenco_attuali, richiesta=richiesta)
    try:
        testo = await llm().testo("ragionamento", None, prompt, max_token=3000,
                                  funzione="context_diagram" if contesto_diagramma else "solution_architect")
    except LLMNonDisponibile as e:
        log.warning("solution architect senza modello: %s", e)
        return riserva(NON_DISPONIBILE)
    try:
        dati = _json_risposta(testo)
    except ValueError:
        return riserva("Si è verificato un errore nell'analisi. Riprova con una descrizione più dettagliata.")
    if dati is None:
        cosa = "sulle interazioni" if contesto_diagramma else "sull'infrastruttura"
        return riserva(f"Analisi in corso. Per favore, fornisci più dettagli {cosa} che vuoi creare.",
                       ["Quali sono i requisiti specifici per questa infrastruttura?"])
    esito: dict[str, Any] = {
        "complete": dati.get("complete") or False,
        "description": dati.get("description") or "Analisi completata",
        chiave_esito: dati.get(chiave_esito) or [],
    }
    if contesto_diagramma:
        return json(esito | extra)
    return json(esito | {"missingFields": dati.get("missingFields") or [], "questions": dati.get("questions") or []})


@router.post("/solution-architect")
@limiter.limit(LIMITE_AGENTI)
async def solution_architect(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        return await _analisi(request, db, contesto_diagramma=False)
    except Exception as e:
        return json({"error": str(e) or "Unknown error"}, 500)


@router.post("/solution-architect/application")
@limiter.limit(LIMITE_AGENTI)
async def context_diagram(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        return await _analisi(request, db, contesto_diagramma=True)
    except Exception as e:
        return json({"error": str(e) or "Unknown error"}, 500)


@router.get("/solution-architect/application")
async def opzioni_context_diagram(db: AsyncSession = Depends(get_db)):
    try:
        return json({"availableApps": await _nomi_applicazioni(db), "interactionTypes": TIPI_INTERAZIONE,
                     "directions": DIREZIONI, "readWriteOptions": LETTURA_SCRITTURA})
    except Exception:
        return json({"error": "Failed to fetch data"}, 500)


# ------------------------------------------------------------------ Enterprise Architect (chat)

PAROLE_CLOUD = ("aws", "amazon", "azure", "gcp", "google cloud", "oracle cloud", "oci", "ibm cloud", "alibaba",
                "cloud")
MAX_ARCHI_CHAT = 600
MAX_APPLICAZIONI_CHAT = 300


def _compatto(testo: str | None) -> str:
    return (testo or "").lower().replace("-", "").replace("_", "").replace(" ", "")


def tipo_farm(f) -> str:
    """on-premise, cloud o ibrida: prima il campo Hosting se dichiarato, poi fornitore, nome e località
    (stessi indizi delle card della mappa, farm-card.tsx)."""
    hosting = _compatto(f.Hosting)
    if "onprem" in hosting:
        return "on-premise"
    if "hybrid" in hosting or "ibrid" in hosting:
        return "ibrida"
    if hosting and any(_compatto(p) in hosting for p in PAROLE_CLOUD):
        return "cloud"
    indizi = " ".join(filter(None, [f.provider, f.name, f.location])).lower()
    if "hybrid" in indizi or "ibrid" in indizi or "multicloud" in _compatto(indizi):
        return "ibrida"
    if "onprem" in _compatto(indizi):
        return "on-premise"
    if any(p in indizi for p in PAROLE_CLOUD):
        return "cloud"
    return "on-premise"


def _sezione_relazioni(archi: list[dict], totale: int) -> str:
    """Una riga per nodo e relazione: «- [applicazione] CRM — usa: Java, Oracle»."""
    gruppi: dict[tuple[str, str, str], list[str]] = {}
    for a in archi:
        gruppi.setdefault((a["da_tipo"], a["da"], a["relazione"]), []).append(f"{a['a']} ({a['a_tipo']})")
    righe = [f"- [{t}] {nome} — {rel}: {', '.join(dest)}" for (t, nome, rel), dest in gruppi.items()]
    nota = f"\n(mostrate {len(archi)} relazioni su {totale})" if totale > len(archi) else ""
    return "\n".join(righe) + nota if righe else "Nessuna relazione registrata"


async def _contesto_database(db: AsyncSession) -> str:
    async def tutti(m):
        return (await db.execute(select(m).order_by(m.id))).scalars().all()

    applicazioni, tecnologie, farm, macchine = (await tutti(Application), await tutti(Technology),
                                                await tutti(Farm), await tutti(Machine))
    archi, totale_archi = await elenco_archi(db, MAX_ARCHI_CHAT)

    def n_macchine(f) -> int:
        return sum(1 for m in macchine if m.farmId == f.id)

    per_tipo: dict[str, list] = {"on-premise": [], "cloud": [], "ibrida": []}
    for f in farm:
        per_tipo[tipo_farm(f)].append(f)

    def sintesi(elenco) -> str:
        return "\n".join(f"- {f.name} ({', '.join(filter(None, [f.provider, f.Hosting, f.location]))}): "
                         f"{n_macchine(f)} macchine" for f in elenco) or "Nessuna"

    elenco_app = "\n".join(f"- {a.name} ({a.status or 'stato non indicato'})"
                           for a in applicazioni[:MAX_APPLICAZIONI_CHAT])
    return f"""
DATI DATABASE:

APPLICAZIONI: Totali {len(applicazioni)}
TECNOLOGIE: Totali {len(tecnologie)}
INFRASTRUTTURA:
- Macchine Totali: {len(macchine)}
- Farm Totali: {len(farm)} (on-premise {len(per_tipo["on-premise"])}, cloud {len(per_tipo["cloud"])}, ibride {len(per_tipo["ibrida"])})

DETTAGLIO FARM ON-PREMISE ({len(per_tipo["on-premise"])}):
{sintesi(per_tipo["on-premise"])}

DETTAGLIO FARM CLOUD ({len(per_tipo["cloud"])}):
{sintesi(per_tipo["cloud"])}

DETTAGLIO FARM IBRIDE ({len(per_tipo["ibrida"])}):
{sintesi(per_tipo["ibrida"])}

ELENCO APPLICAZIONI (nome e stato):
{elenco_app or 'Nessuna'}

RELAZIONI DIRETTE (nodo di partenza — relazione: nodi di arrivo):
{_sezione_relazioni(archi, totale_archi)}
"""


async def _testo_unico(testo: str):
    yield testo


@router.post("/chat")
@limiter.limit(LIMITE_AGENTI)
async def chat(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        corpo = await request.json()
        messaggi = corpo.get("messages") if isinstance(corpo, dict) else None
        if not isinstance(messaggi, list):
            return json({"error": "Invalid messages format"}, 400)
        if not llm().disponibile():
            return json({"error": "No AI provider configured. Please set " + NON_CONFIGURATO}, 500)
        storia = [{"role": m.get("role"), "content": m.get("content")} for m in messaggi
                  if isinstance(m, dict) and m.get("role") in ("user", "assistant") and isinstance(m.get("content"), str)]
        domanda = next((m["content"] for m in reversed(storia) if m["role"] == "user"), "")
        rifiuto = await _messaggio_bloccato(domanda) if domanda else None
        intestazioni = {"Cache-Control": "no-store"}
        if rifiuto:
            return StreamingResponse(_testo_unico(rifiuto), media_type="text/plain; charset=utf-8", headers=intestazioni)
        sistema = carica_prompt("chat_sistema", contesto=await _contesto_database(db))
        flusso = llm().stream("rapido", sistema, storia, funzione="chat", max_token=2000)
        try:
            primo = await anext(flusso)
        except StopAsyncIteration:
            primo = ""
        except LLMNonDisponibile as e:
            log.warning("chat senza modello: %s", e)
            return StreamingResponse(_testo_unico(NON_DISPONIBILE), media_type="text/plain; charset=utf-8",
                                     headers=intestazioni)

        async def resto():
            yield primo
            try:
                async for pezzo in flusso:
                    yield pezzo
            except LLMNonDisponibile as e:  # interruzione a metà: l'utente vede dove si è fermata
                log.warning("chat interrotta: %s", e)
                yield "\n\n[" + NON_DISPONIBILE + "]"

        return StreamingResponse(resto(), media_type="text/plain; charset=utf-8", headers=intestazioni)
    except Exception as e:
        return json({"error": str(e) or "Unknown error"}, 500)


# ------------------------------------------------------------------ estrazione da documenti

def _modifiche_valide(grezze: Any) -> list[dict]:
    """Solo voci con tipo, azione e dati coerenti: il resto del testo del modello non arriva all'utente."""
    if not isinstance(grezze, list):
        return []
    valide = []
    for c in grezze:
        if not isinstance(c, dict) or c.get("type") not in ("application", "technology", "infrastructure"):
            continue
        if c.get("action") not in ("create", "update") or not isinstance(c.get("data"), dict):
            continue
        valide.append(c)
    return valide


def _confidenza(c: dict) -> float | None:
    v = c.get("confidence")
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def _avviso_dimensione(n: int) -> dict | None:
    k = round(n / 1000)
    stima = int(arrotonda(n * 0.75))
    if n > 500000:
        return {"level": "critical", "message": f"Documento molto grande ({k}k caratteri). L'elaborazione potrebbe "
                f"richiedere diversi minuti e la risposta potrebbe essere incompleta o superare la capacità elaborativa.",
                "estimatedTokens": stima}
    if n > 200000:
        return {"level": "warning", "message": f"Documento grande ({k}k caratteri). L'elaborazione richiederà più "
                f"tempo del normale.", "estimatedTokens": stima}
    if n > 100000:
        return {"level": "info", "message": f"Documento di dimensioni considerevoli ({k}k caratteri).",
                "estimatedTokens": stima}
    return None


@router.post("/parse-document")
@limiter.limit(LIMITE_AGENTI)
async def analizza_documento(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        modulo = await request.form()
        f = modulo.get("file")
        if not f:
            return json({"error": "No file provided"}, 400)
        if not isinstance(f, UploadFile):
            raise TypeError("file.text is not a function")
        grezzo = await f.read(LIMITE_DOCUMENTO + 1)
        if len(grezzo) > LIMITE_DOCUMENTO:
            return json({"error": "File troppo grande", "message": "Il file non deve superare 5MB."}, 400)
        contenuto = grezzo.decode("utf-8", errors="replace")
        n = len(contenuto.encode("utf-16-le")) // 2  # String.length di JavaScript conta unità UTF-16
        avviso = _avviso_dimensione(n)
        if not llm().disponibile():
            return json({"error": NON_CONFIGURATO}, 500)

        async def primi(m, *campi):
            righe = (await db.execute(select(m).order_by(m.id).limit(500))).scalars().all()
            return [{c: getattr(r, c) for c in campi} for r in righe]

        contesto = {
            "applications": await primi(Application, "id", "alias", "name"),
            "technologies": await primi(Technology, "id", "name"),
            "infrastructure": await primi(Infrastructure, "id", "name"),
        }
        prompt = carica_prompt("parse_documento", contesto=stringify(contesto, 2), documento=contenuto)
        testo = await llm().testo("ragionamento", None, prompt, funzione="parse_document", max_token=8192)
        m = re.search(r"\[[\s\S]*\]", testo)
        modifiche = _modifiche_valide(_json.loads(m.group(0))) if m else []
        if modifiche:
            valori = [_confidenza(c) for c in modifiche]
            media = sum(v for v in valori if v is not None) / len(modifiche) if all(v is not None for v in valori) else None
            if media is not None and media < 0.4:
                return json({
                    "success": False,
                    "error": "Documento non pertinente",
                    "message": "Il documento non sembra contenere informazioni rilevanti per l'architettura aziendale "
                               f"(confidence media: {int(arrotonda(media * 100))}%). Carica un documento con dati su "
                               "applicazioni, tecnologie o infrastrutture.",
                    "avgConfidence": arrotonda(media * 100) / 100,
                    "sizeWarning": avviso,
                }, 400)
        filtrate = [c for c in modifiche if (_confidenza(c) or 0) >= 0.4 and _confidenza(c) is not None]

        def conta(campo, valore):
            return sum(1 for c in filtrate if c.get(campo) == valore)

        return json({
            "success": True,
            "changes": filtrate,
            "summary": {"total": len(filtrate), "applications": conta("type", "application"),
                        "technologies": conta("type", "technology"), "infrastructure": conta("type", "infrastructure"),
                        "creates": conta("action", "create"), "updates": conta("action", "update")},
            "filtered": {"lowConfidence": len(modifiche) - len(filtrate), "totalParsed": len(modifiche)},
            "sizeWarning": avviso,
            "documentStats": {"characters": n, "estimatedTokens": int(arrotonda(n * 0.75))},
        })
    except Exception as e:
        messaggio = str(e) or "Failed to parse document"
        if any(k in messaggio for k in ("quota", "limit", "429")):
            return json({"error": "Quota API superata", "message": "Il documento è troppo grande o hai raggiunto il "
                         "limite di richieste. Riprova con un documento più piccolo o attendi qualche minuto."}, 429)
        return json({"error": messaggio}, 500)
