# 0002 · Un solo client del modello, OpenAI

**Contesto.** Chat e Solution Architect usavano Groq (Llama 3.3 70B) con Gemini come riserva, il
parser Gemini; le chiavi stavano in `.env.local` del frontend e nessuna chiamata era tracciata. Il
framework chiede un unico punto di creazione del client, costi tracciati e un modello finto per i test.

**Decisione.** `app/ai/llm.py` con `ClientLLM` (OpenAI, `gpt-5.4-mini`; `gpt-5.4-nano` per il
guardrail), tracce in `tracce_ai`, tetto di spesa mensile, `imposta_llm()` per i test. Prompt in file
versionati (`app/ai/prompt/`), generati dai template originali. Senza fornitore (`FORNITORE_AI=nessuno`
o chiave assente) gli endpoint rispondono come l'originale senza chiavi; se il fornitore non risponde o
il credito è finito, risposte di riserva dichiarate. Le variabili vuote del `.env` valgono come non
impostate (`env_ignore_empty`): un `OPENAI_BASE_URL=` vuoto mandava ogni chiamata all'indirizzo "".

**Conseguenze.** Una sola chiave, in `backend/.env`, mai nel browser. Le risposte cambiano modello,
quindi non sono identiche a quelle di Groq: il contratto di parità le prova senza fornitore. Con
l'account attuale OpenAI risponde 429 («no credits remaining»): il parser dice «Quota API superata»,
chat e Solution Architect danno la risposta di riserva.
