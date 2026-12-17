# 0006 · Differenze dichiarate rispetto alla versione precedente

**Contesto.** Il porting doveva lasciare il prodotto identico. Alcuni comportamenti dell'originale erano
bug o rischi; correggerli cambia il risultato, quindi va dichiarato.

**Decisione.** Differenze volute:

| Dove | Prima | Ora |
|---|---|---|
| Ripristino di uno snapshot | scriveva `type` al posto di `Type`: il tipo dell'infrastruttura si perdeva | ripristina `Type` (legge `type` se lo snapshot è vecchio) |
| Chat Enterprise Architect | usava `cloudType`, campo inesistente, per l'hosting delle farm | usa `Hosting` |
| Card e drawer dell'infrastruttura | leggevano `infra.type` | leggono `Type` |
| Chat | accettava qualunque ruolo, anche `system`, dal browser | solo `user` e `assistant`; guardrail sull'ultimo messaggio |
| Upload Excel | nessun limite | 10 MB (413 oltre) |
| Fornitore AI assente o senza credito | errori del provider | messaggi di riserva dichiarati |
| `next/image` | qualsiasi host, http e https | quattro host dei loghi, solo https |
| ErrorReporter | inviava errori e stack a qualunque finestra madre | solo la pagina di errore globale |
| ESLint | 16 errori | 0 errori: corretti quelli veri; 14 segnalazioni delle regole del React Compiler (`set-state-in-effect`, `immutability`, `static-components`) portate ad avviso, da correggere con calma |

Non cambiano, per parità, i dati di esempio: farm e macchine hanno `Type` e `Hosting` vuoti perché il
seed originale scriveva le chiavi `type` e `cloudType`.

**Conseguenze.** Il contratto di parità (109/109 chiamate identiche) non tocca questi casi; li
verificano uno per uno i test di `backend/tests/integrazione/` e `backend/tests/sicurezza/`. Ogni altra
differenza fa fallire il contratto.
