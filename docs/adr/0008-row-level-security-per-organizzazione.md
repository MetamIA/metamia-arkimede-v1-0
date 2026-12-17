# 0008 · Row-Level Security per organizzazione

**Contesto.** DB-04: con il login più utenti possono usare la stessa installazione. In ARKimede i dati
(metamodello, storico, soluzioni) appartengono a un'azienda, non a un progetto come in planneRINO.

**Decisione.** Isolamento per organizzazione, nel database:
- migrazione `004_accesso_rls`: colonna `organizzazione text not null` su 11 tabelle, con default preso
  da `app.organizzazione` (o `metamia` per i dati esistenti); indice; RLS attiva; policy
  `per_organizzazione` in lettura e scrittura (`USING` e `WITH CHECK`); `solution_components` unico per
  (organizzazione, component_id);
- il backend si collega come `arkimede_app`, che non possiede le tabelle (quindi la RLS vale anche per
  lui), non può creare tabelle né cancellare l'audit;
- `rls.py` (identico a planneRINO) dichiara `app.utente` e `app.organizzazione` all'inizio di ogni
  transazione, dal token;
- la colonna non è nei modelli SQLAlchemy: le risposte delle API non cambiano (contratto di parità
  109/109 identico).

**Alternative scartate.** Filtro per organizzazione nel codice di ogni query: si dimentica facilmente e
non protegge da un errore. RLS per utente: in ARKimede il patrimonio è condiviso dal team.

**Conseguenze.** Un errore di filtro nel codice non può più mostrare dati di altre organizzazioni.
Componente `db-rls` del framework, hybrid: il nucleo (ruolo, `rls.py`, permessi) è comune con planneRINO,
il criterio della policy è del prodotto.
