"""Grafo del metamodello (DB-05): relazioni ricavate dai campi dell'inventario, impatto e dipendenze."""


async def _nodo(client, q: str, tipo: str) -> dict:
    return next(n for n in (await client.get("/api/grafo/nodi", params={"q": q, "tipo": tipo})).json() if n["etichetta"] == q)


async def test_dipendenze_e_impatto_di_sap(client):
    sap = await _nodo(client, "SAP S/4HANA", "applicazione")
    dip = (await client.get(f"/api/grafo/applicazione/{sap['id']}/impatto", params={"direzione": "dipendenze"})).json()
    trovati = {(n["tipo"], n["etichetta"], n["via"]) for n in dip["nodi"]}
    assert ("tecnologia", "Oracle DB", "usa") in trovati
    assert ("infrastruttura", "PROD-APP-SRV-01", "ospita") in trovati

    oracle = await _nodo(client, "Oracle DB", "tecnologia")
    imp = (await client.get(f"/api/grafo/tecnologia/{oracle['id']}/impatto")).json()
    assert ("applicazione", "SAP S/4HANA") in {(n["tipo"], n["etichetta"]) for n in imp["nodi"]}
    assert all(n["percorso"][0] == "Oracle DB" and n["distanza"] == len(n["percorso"]) - 1 for n in imp["nodi"])


async def test_impatto_transitivo_di_una_farm(client):
    farm = (await client.get("/api/grafo/nodi", params={"tipo": "farm"})).json()[0]
    imp = (await client.get(f"/api/grafo/farm/{farm['id']}/impatto", params={"salti": 2})).json()
    assert imp["nodi"] and {n["tipo"] for n in imp["nodi"]} == {"macchina"}
    assert len({(n["tipo"], n["id"]) for n in imp["nodi"]}) == len(imp["nodi"])  # ogni nodo una volta sola


async def test_scheda_non_risolti_ed_errori(client):
    sap = await _nodo(client, "SAP S/4HANA", "applicazione")
    scheda = (await client.get(f"/api/grafo/applicazione/{sap['id']}")).json()
    assert {(r["relazione"], r["verso"], r["nodo"]["etichetta"]) for r in scheda["relazioni"]} >= {
        ("usa", "uscente", "Oracle DB"), ("ospita", "entrante", "PROD-APP-SRV-01")}
    nr = (await client.get("/api/grafo/non-risolti")).json()
    assert all(r["nome"] and r["campo"] for r in nr)
    assert (await client.get("/api/grafo/sconosciuto/1")).status_code == 422
    assert (await client.get("/api/grafo/applicazione/999999")).status_code == 404
    assert (await client.get(f"/api/grafo/applicazione/{sap['id']}/impatto", params={"salti": 50})).status_code == 422
