"""ARKimede API: crea l'app, registra middleware (CORS, intestazioni, limiti, audit) e router.

Le route hanno gli stessi percorsi delle API Next.js originali (/api/...): il frontend le raggiunge attraverso
il proprio BFF (src/app/api/[...path]/route.ts), che inoltra al backend sulla rete interna del compose.
"""
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.ai.llm import llm
from app.config import get_settings
from app.routers import assistenti, catalogo, excel, grafo, inventario, storico
from app.sicurezza import auth
from app.sicurezza.audit import RegistroAudit
from app.sicurezza.intestazioni import IntestazioniSicurezza
from app.sicurezza.limiti import limite_predefinito, limiter

settings = get_settings()

# autenticazione e limite predefinito valgono per tutte le route; /health resta pubblica ed esente
app = FastAPI(title="ARKimede API", version="1.0.0", dependencies=[Depends(auth.utente_corrente), Depends(limite_predefinito)])

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ordine: l'ultimo aggiunto è il più esterno. Le intestazioni coprono anche i 429 e gli errori di CORS.
app.add_middleware(RegistroAudit)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origini.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
app.add_middleware(IntestazioniSicurezza)

app.include_router(inventario.router)
app.include_router(storico.router)
app.include_router(catalogo.router)
app.include_router(excel.router)
app.include_router(assistenti.router)
app.include_router(grafo.router)


@app.get("/health")
@limiter.exempt
async def health():
    return {"status": "ok", "service": "ARKimede API"}


@app.get("/health/sicurezza")
@limiter.exempt
async def health_sicurezza(request: Request):
    """Come gira l'istanza: modalità di autenticazione e fornitore AI (nessun segreto)."""
    return {"autenticazione": auth.modalita(), "fornitore_ai": "openai" if llm().disponibile() else "nessuno"}
