"""Chi vede quali dati in ARKimede (parte specifica del prodotto, usata da app/sicurezza/iniziale.py).

L'inventario appartiene a un'organizzazione (colonna «organizzazione», Row Level Security della migrazione 004):
un utente vede e modifica solo i dati della propria, quella scritta dall'IdP in app_metadata.organizzazione del
token. I dati di esempio li carica la migrazione 003 e vanno all'organizzazione predefinita; il primo utente
riceve quella organizzazione (PRIMO_UTENTE_ORGANIZZAZIONE o ORGANIZZAZIONE_PREDEFINITA).
"""


async def dati_esempio() -> None:
    """I dati di esempio di ARKimede sono nella migrazione 003: niente da fare qui."""


async def dopo_preparazione(c) -> None:  # noqa: ARG001 - le righe hanno già l'organizzazione (default di colonna)
    """Nessun passo: le righe senza identità ricevono l'organizzazione predefinita dal default della colonna."""


async def primo_utente(c, utente_id: str, organizzazione: str) -> None:  # noqa: ARG001
    """L'accesso dipende solo dall'organizzazione nel token, scritta dall'IdP alla creazione dell'utente."""
