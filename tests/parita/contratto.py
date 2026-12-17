"""ARKimede · contratto delle API: parità di comportamento fra due versioni del prodotto.

Esegue una sequenza deterministica di chiamate (letture con filtri, creazioni, modifiche, cancellazioni,
errori di validazione, commit con snapshot e ripristino, Excel, loghi) e scrive le risposte normalizzate
(date e orari sostituiti da <ts>, Excel letto cella per cella). Si esegue su un database appena popolato
con i dati di esempio: lo stesso ordine di chiamate dà gli stessi id.

  python tests/parita/contratto.py http://localhost:3001 > esito.json
  python tests/parita/contratto.py --confronta attesi.json esito.json
"""
import io
import json
import re
import sys

import httpx
import openpyxl

TS = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?")
DATA_FILE = re.compile(r"\d{4}-\d{2}-\d{2}(?=\.xlsx)")


def normalizza(x):
    if isinstance(x, str):
        return DATA_FILE.sub("<data>", TS.sub("<ts>", x))
    if isinstance(x, list):
        return [normalizza(v) for v in x]
    if isinstance(x, dict):
        return {k: normalizza(v) for k, v in x.items()}
    return x


def excel(contenuto: bytes) -> dict:
    wb = openpyxl.load_workbook(io.BytesIO(contenuto))
    fogli = {}
    for ws in wb.worksheets:
        righe = [[c for c in r] for r in ws.iter_rows(values_only=True)]
        while righe and all(v in (None, "") for v in righe[-1]):
            righe.pop()
        convalide = sorted({(str(dv.sqref).split(":")[0][0], dv.formula1) for dv in ws.data_validations.dataValidation})
        fogli[ws.title] = {"righe": righe, "convalide": [list(v) for v in convalide],
                           "colonne": {k: round(v.width or 0) for k, v in sorted(ws.column_dimensions.items()) if v.width}}
    return fogli


class Sonda:
    def __init__(self, base: str):
        self.c = httpx.Client(base_url=base, timeout=60)
        self.esiti = []

    def __call__(self, nome, metodo, url, **kw):
        r = self.c.request(metodo, url, **kw)
        tipo = r.headers.get("content-type", "").split(";")[0]
        if "spreadsheetml" in tipo:
            corpo = {"excel": excel(r.content), "allegato": r.headers.get("content-disposition", "").replace('"', "")}
        elif tipo == "application/json":
            corpo = r.json()
        else:
            corpo = r.text[:200]
        self.esiti.append({"nome": nome, "stato": r.status_code, "tipo": tipo, "corpo": normalizza(corpo)})
        return r


def sequenza(s: Sonda):
    # letture e filtri
    for ent in ("applications", "technologies", "farms", "machines"):
        s(f"{ent}: elenco", "GET", f"/api/{ent}")
        s(f"{ent}: pagina", "GET", f"/api/{ent}?limit=3&offset=2")
        s(f"{ent}: per id", "GET", f"/api/{ent}?id=2")
        s(f"{ent}: id non numerico", "GET", f"/api/{ent}?id=abc")
        s(f"{ent}: id inesistente", "GET", f"/api/{ent}?id=99999")
        s(f"{ent}: limite oltre 500", "GET", f"/api/{ent}?limit=900")
    s("applications: ricerca minuscola", "GET", "/api/applications?search=sap")
    s("applications: ricerca maiuscola", "GET", "/api/applications?search=SAP")
    s("applications: filtro stato", "GET", "/api/applications?status=Production")
    s("applications: filtro area", "GET", "/api/applications?area=Finance")
    s("technologies: ricerca", "GET", "/api/technologies?search=oracle")
    s("technologies: categoria", "GET", "/api/technologies?category=Database")
    s("farms: tipo", "GET", "/api/farms?type=Cloud")
    s("farms: ricerca", "GET", "/api/farms?search=milano")
    s("machines: per farm", "GET", "/api/machines?farmId=1")
    s("machines: ricerca ip", "GET", "/api/machines?search=10.0")
    s("capabilities", "GET", "/api/capabilities")
    s("settings", "GET", "/api/settings")
    s("changelogs: elenco", "GET", "/api/changelogs")
    s("changelogs: stato non valido", "GET", "/api/changelogs?status=bogus")
    s("changelogs: entity_type non valido", "GET", "/api/changelogs?entity_type=bogus")
    s("changelogs: statistiche", "GET", "/api/changelogs/stats")
    s("snapshots: elenco", "GET", "/api/snapshots")
    s("solution-architect: contesto", "GET", "/api/solution-architect/application")
    for logo in ("SAP", "python", "Salesforce CRM", "acme.io", "Foo Bar"):
        s(f"logo {logo}", "GET", f"/api/logo/{logo}")

    # applicazioni
    s("app: crea senza alias", "POST", "/api/applications", json={"name": "X"})
    s("app: crea con nome vuoto", "POST", "/api/applications", json={"alias": "x", "name": "  "})
    r = s("app: crea", "POST", "/api/applications", json={"alias": " test-app ", "name": " Test App ", "description": "  prova ", "status": "Production", "area": ""})
    nuovo = r.json().get("id")
    s("app: modifica", "PUT", f"/api/applications?id={nuovo}", json={"name": "Test App 2", "notes": "  nota  ", "cloud": None})
    s("app: modifica nome vuoto", "PUT", f"/api/applications?id={nuovo}", json={"name": " "})
    s("app: modifica senza id", "PUT", "/api/applications", json={"name": "y"})
    s("app: modifica inesistente", "PUT", "/api/applications?id=99999", json={"name": "y"})
    s("app: dopo la modifica", "GET", f"/api/applications?id={nuovo}")
    s("app: cancella", "DELETE", f"/api/applications?id={nuovo}")
    s("app: cancella di nuovo", "DELETE", f"/api/applications?id={nuovo}")

    # tecnologie
    s("tech: crea senza nome", "POST", "/api/technologies", json={"category": "X"})
    r = s("tech: crea", "POST", "/api/technologies", json={"name": " Rust ", "category": "Language", "vendor": "Mozilla"})
    nuovo = r.json().get("id")
    s("tech: modifica", "PUT", f"/api/technologies?id={nuovo}", json={"version": "1.83", "vendor": None})
    s("tech: modifica nome vuoto", "PUT", f"/api/technologies?id={nuovo}", json={"name": ""})
    s("tech: cancella", "DELETE", f"/api/technologies?id={nuovo}")

    # farm e macchine
    s("farm: crea senza nome", "POST", "/api/farms", json={"location": "x"})
    r = s("farm: crea", "POST", "/api/farms", json={"name": " Farm Test ", "type": " Cloud ", "cloudType": "AWS", "location": "Roma"})
    farm = r.json().get("id")
    s("farm: modifica", "PUT", f"/api/farms?id={farm}", json={"Hosting": "Azure", "description": "  d "})
    s("macchina: crea senza farm", "POST", "/api/machines", json={"name": "vm"})
    s("macchina: farm non numerica", "POST", "/api/machines", json={"name": "vm", "farmId": "abc"})
    r = s("macchina: crea", "POST", "/api/machines", json={"name": " vm-test ", "farmId": str(farm), "type": "VM", "ipAddress": "10.9.9.9"})
    mac = r.json().get("id")
    s("macchina: modifica", "PUT", f"/api/machines?id={mac}", json={"status": "inactive", "os": "Ubuntu", "farmId": "x"})
    s("macchina: modifica valida", "PUT", f"/api/machines?id={mac}", json={"status": "inactive", "os": " Ubuntu "})
    s("macchina: cancella", "DELETE", f"/api/machines?id={mac}")
    s("farm: cancella", "DELETE", f"/api/farms?id={farm}")

    # changelog manuali
    s("changelog: senza tipo", "POST", "/api/changelogs", json={"entityType": "application", "changes": {"a": 1}})
    s("changelog: confidence fuori scala", "POST", "/api/changelogs", json={"actionType": "manual_edit", "entityType": "application", "changes": {"a": 1}, "confidence": 2})
    s("changelog: changes lista", "POST", "/api/changelogs", json={"actionType": "manual_edit", "entityType": "application", "changes": [1]})
    r = s("changelog: crea", "POST", "/api/changelogs", json={"actionType": "manual_edit", "entityType": "application", "changes": {"campo": "nome", "valore": 1.5}, "entityId": "3", "entityAlias": " sap ", "confidence": "0.9"})
    cl = r.json().get("id")
    s("changelog: per id", "GET", f"/api/changelogs?id={cl}")
    s("changelog: modifica vuota", "PUT", f"/api/changelogs?id={cl}", json={})
    s("changelog: approva", "PUT", f"/api/changelogs?id={cl}", json={"status": "approved"})
    s("changelog: filtro stato", "GET", "/api/changelogs?status=approved")
    s("changelog: cancella", "DELETE", f"/api/changelogs?id={cl}")

    # snapshot manuale
    s("snapshot: senza data", "POST", "/api/snapshots", json={"changesCount": 1})
    s("snapshot: count negativo", "POST", "/api/snapshots", json={"data": {"a": 1}, "changesCount": -1})
    r = s("snapshot: crea", "POST", "/api/snapshots", json={"data": {"applications": [], "x": [1, 2]}, "changesCount": 0, "description": "manuale"})
    sn = r.json().get("id")
    s("snapshot: per id", "GET", f"/api/snapshots?id={sn}")
    s("snapshot: cancella", "DELETE", f"/api/snapshots?id={sn}")

    # commit atomico + ripristino
    s("commit: senza lista", "POST", "/api/commit-changes", json={"changes": "no"})
    r = s("commit: applica", "POST", "/api/commit-changes", json={"changes": [
        {"type": "application", "action": "create", "data": {"alias": "doc-app", "name": "Doc App", "status": "Production"}, "confidence": 0.9},
        {"type": "technology", "action": "update", "id": 1, "data": {"version": "99"}, "confidence": 0.7},
        {"type": "infrastructure", "action": "create", "data": {"name": "Server Doc", "Type": "VM", "location": "Milano"}, "confidence": 0.8},
        {"type": "application", "action": "update", "id": 2, "data": {"notes": "da documento"}, "confidence": 0.95},
    ]})
    snap = r.json().get("snapshotId")
    s("commit: changelog prodotti", "GET", "/api/changelogs?limit=10")
    s("commit: statistiche", "GET", "/api/changelogs/stats")
    s("commit: snapshot", "GET", "/api/snapshots")
    s("commit: applicazioni dopo", "GET", "/api/applications")
    s("ripristino: id non valido", "POST", "/api/snapshots/abc/restore")
    s("ripristino: inesistente", "POST", "/api/snapshots/99999/restore")
    s("ripristino: snapshot del commit", "POST", f"/api/snapshots/{snap}/restore")
    s("ripristino: applicazioni dopo", "GET", "/api/applications")
    s("ripristino: tecnologie dopo", "GET", "/api/technologies?limit=3")

    # capability
    s("capabilities: richiesta non valida", "POST", "/api/capabilities", json={})
    s("capabilities: reset", "POST", "/api/capabilities", json={"reset": True})

    # Excel del Solution Architect (infrastruttura)
    s("excel infra: modello", "GET", "/api/solution-architect/excel/download")
    comp = [{"ComponentID": "INF-101", "ComponentType": "VM", "Name": "app-01", "Layer": "BE", "RAM_GB": 16}]
    r = s("excel infra: esporta", "POST", "/api/solution-architect/excel/download", json={"components": comp})
    s("excel infra: reimporta", "POST", "/api/solution-architect/excel/upload", files={"file": ("x.xlsx", r.content)})
    s("excel infra: senza file", "POST", "/api/solution-architect/excel/upload", files={"altro": ("x.txt", b"x")})
    # Excel del context diagram
    s("excel app: modello", "GET", "/api/solution-architect/application/excel/download")
    inter = [{"id": 1, "source": "Client", "target": "SAP S/4HANA", "interaction": "Request", "direction": "Inbound", "read_write": "Write", "description": "ordine"}]
    r = s("excel app: esporta", "POST", "/api/solution-architect/application/excel/download", json={"interactions": inter})
    s("excel app: reimporta", "POST", "/api/solution-architect/application/excel/upload", files={"file": ("x.xlsx", r.content)})

    # AI: solo validazione (senza chiamare i modelli)
    s("chat: messaggi non validi", "POST", "/api/chat", json={"messages": "ciao"})
    s("solution architect: prompt mancante", "POST", "/api/solution-architect", json={})
    s("context diagram: prompt mancante", "POST", "/api/solution-architect/application", json={"prompt": 3})


def confronta(a: str, b: str) -> int:
    attesi, esiti = json.load(open(a)), json.load(open(b))
    diversi = 0
    for x, y in zip(attesi, esiti):
        if x != y:
            diversi += 1
            print(f"✗ {x['nome']}\n  atteso: {json.dumps(x, ensure_ascii=False)[:600]}\n  ottenuto: {json.dumps(y, ensure_ascii=False)[:600]}")
    if len(attesi) != len(esiti):
        diversi += 1
        print(f"✗ numero di chiamate diverso: {len(attesi)} contro {len(esiti)}")
    print(f"{len(attesi) - diversi}/{len(attesi)} chiamate identiche")
    return 1 if diversi else 0


if __name__ == "__main__":
    if sys.argv[1] == "--confronta":
        sys.exit(confronta(sys.argv[2], sys.argv[3]))
    s = Sonda(sys.argv[1])
    sequenza(s)
    print(json.dumps(s.esiti, ensure_ascii=False, indent=1, default=str))
