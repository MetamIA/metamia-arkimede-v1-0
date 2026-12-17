"""Configurazione tipizzata (pydantic-settings): variabili d'ambiente o backend/.env."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # env_ignore_empty: «OPENAI_BASE_URL=» vuoto (come in .env.example) vale come non impostato, non come indirizzo ""
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", env_ignore_empty=True)

    database_url: str = "postgresql+asyncpg://arkimede:arkimede@127.0.0.1:5433/arkimede"
    # PostgreSQL gestito (DB-06): TLS obbligatorio con DATABASE_SSL=require o verify-full (+ DATABASE_SSL_CA)
    database_ssl: str | None = None
    database_ssl_ca: str | None = None
    database_pool: int = 5

    # --- AI (fabbrica unica in app/ai/llm.py) ---
    fornitore_ai: str = "openai"  # openai | nessuno (le funzioni AI rispondono che il modello non è configurato)
    openai_api_key: str = ""
    openai_base_url: str | None = None
    modello_rapido: str = "gpt-5.4-mini"
    modello_ragionamento: str = "gpt-5.4-mini"
    modello_guardrail: str = "gpt-5.4-nano"
    timeout_llm_s: float = 60.0
    tetto_spesa_mensile_eur: float = 20.0

    # --- sicurezza ---
    # SEC-01: con AUTH_JWKS_URL impostata ogni API (tranne /health) richiede un JWT valido dell'IdP;
    # senza, l'app gira in modalità locale (un solo utente, «locale») e lo dichiara in /health/sicurezza.
    auth_jwks_url: str | None = None
    auth_issuer: str | None = None
    auth_audience: str | None = None
    # organizzazione dei dati esistenti, dell'utente della modalità locale e del primo utente creato (app/sicurezza/iniziale.py)
    organizzazione_predefinita: str = "metamia"
    cors_origini: str = "http://localhost:3001,http://127.0.0.1:3001"
    limite_api: str = "50 per 10 seconds"  # per endpoint e per client, finestra mobile (SEC-11)
    limite_agenti: str = "10/minute"  # chiamate al modello


@lru_cache
def get_settings() -> Settings:
    return Settings()
