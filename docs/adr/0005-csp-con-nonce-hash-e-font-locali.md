# 0005 · CSP con nonce, hash per gli stili delle librerie, font serviti dall'app

**Contesto.** L'originale non aveva CSP, caricava i font da Google e accettava immagini da qualsiasi
host, anche in http. Con la CSP di planneRINO (stili solo con nonce) tre librerie, sonner,
react-zoom-pan-pinch e Radix ScrollArea, iniettano un proprio `<style>` senza nonce: il browser lo
bloccava, e notifiche, mappa e chat perdevano gli stili. La NRT lo ha rilevato come errori in console.

**Decisione.** `src/proxy.ts` genera un nonce per richiesta (`script-src 'nonce-…' 'strict-dynamic'`) e
autorizza i tre fogli delle librerie con l'hash SHA-256 del loro contenuto esatto, più l'hash del
`<style>` vuoto che sonner inserisce prima di riempirlo. `'unsafe-inline'` resta solo in
`style-src-attr`. Font (IBM Plex Sans, Space Grotesk) scaricati da `next/font` alla build. Immagini:
solo i quattro host dei loghi, in https.

**Conseguenze.** 0 violazioni CSP sulle sei pagine, ZAP senza avvisi. Se una nuova versione di quelle
librerie cambia il CSS, l'hash non corrisponde più: la NRT fallisce con un errore CSP in console e
l'hash va ricalcolato. Le pagine sono renderizzate a richiesta.
