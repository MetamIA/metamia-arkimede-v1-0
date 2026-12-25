// Chiamate del browser alle API dell'app, sempre attraverso il BFF (/api/*). Stessa firma di fetch: si usa al suo posto
// in tutta l'interfaccia. Quando il BFF dichiara la sessione scaduta (SEC-01, src/lib/sessione.ts) porta al login
// e poi di nuovo a questa pagina. Ogni altra risposta, 401 compresi, resta a chi ha fatto la chiamata.
let versoLogin = false;

export async function fetchApi(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const r = await fetch(input, init);
  if (r.status === 401 && r.headers.get("x-sessione") === "scaduta" && !versoLogin && window.location.pathname !== "/login") {
    versoLogin = true; // più chiamate parallele, un solo passaggio al login
    window.location.assign(`/login?da=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }
  return r;
}
