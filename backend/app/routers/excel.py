"""Import ed export Excel del Solution Architect: componenti d'infrastruttura e interazioni del context diagram.

Porta di src/app/api/solution-architect/{excel,application/excel}/{download,upload}: l'originale usava SheetJS
(infrastruttura) ed ExcelJS (context diagram); qui openpyxl produce gli stessi fogli: stesse intestazioni, righe,
larghezze di colonna, convalide a elenco, nomi dei file. I file .xls si leggono con xlrd.
"""
import csv
import io
import zipfile
from datetime import datetime, timezone
from typing import Any

import openpyxl
from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse, Response
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.datastructures import UploadFile

from app.comune import json
from app.database import get_db
from app.js import parse_int, stringa, vero
from app.models import Application

router = APIRouter(prefix="/api/solution-architect", tags=["excel"])

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
LIMITE_FILE = 10 * 1024 * 1024  # un foglio del metamodello pesa pochi kB: oltre i 10 MB è un errore o un abuso

CAMPI_METAMODELLO = [
    "ComponentID", "ComponentType", "Name", "Description", "Layer", "Environment", "IPAddress", "Hostname", "OS",
    "CPU", "RAM_GB", "Storage_GB", "Location", "Provider", "NetworkZone", "VLAN", "Target", "Port",
]
ESEMPIO = [
    dict(zip(CAMPI_METAMODELLO, ["INF-001", "Server", "web-01", "Front-end web server", "FE", "Prod", "10.0.1.10",
                                 "web-01.mydomain.local", "Ubuntu 22.04", "4 vCPU", "8", "100", "Rome-DC1", "On-Prem",
                                 "vnet-web-subnet", "101", "INF-002", "3306"])),
    dict(zip(CAMPI_METAMODELLO, ["INF-002", "DB", "db-primary", "Primary relational DB", "DATA", "Prod", "10.0.2.5",
                                 "db-primary.mydomain.local", "RHEL 8", "8 vCPU", "32", "2000", "Rome-DC1", "On-Prem",
                                 "vnet-db-subnet", "102", "-", "-"])),
]
TIPI_INTERAZIONE = ["Request", "Synchronous API Call", "Asynchronous Event", "Notification", "Batch Process",
                    "File Transfer", "Message Queue"]
DIREZIONI = ["Inbound", "Outbound", "Bidirectional"]
LETTURA_SCRITTURA = ["Read", "Write", "Read/Write"]
COLONNE_INTERAZIONI = [("id", 8), ("source", 30), ("target", 30), ("interaction", 25), ("direction", 15),
                       ("read_write", 15), ("description", 60)]


VUOTO = "\u2063vuoto\u2063"  # segnaposto: openpyxl non scrive le celle con testo vuoto, ExcelJS sì


def _salva(wb: openpyxl.Workbook) -> bytes:
    """Salva il file; i segnaposto diventano celle di testo vuoto, come in ExcelJS."""
    buf = io.BytesIO()
    wb.save(buf)
    entrata, uscita = zipfile.ZipFile(io.BytesIO(buf.getvalue())), io.BytesIO()
    with zipfile.ZipFile(uscita, "w", zipfile.ZIP_DEFLATED) as z:
        for voce in entrata.infolist():
            dati = entrata.read(voce.filename)
            if voce.filename == "xl/sharedStrings.xml" or voce.filename.startswith("xl/worksheets/"):
                dati = dati.replace(f"<t>{VUOTO}</t>".encode(), b"<t></t>")
            z.writestr(voce, dati)
    return uscita.getvalue()


def _xlsx(wb: openpyxl.Workbook, nome_file: str, virgolette: bool = False) -> Response:
    contenuto = _salva(wb)
    nome = f'"{nome_file}"' if virgolette else nome_file
    return Response(contenuto, media_type=XLSX, headers={"Content-Disposition": f"attachment; filename={nome}"})


def _larghezze(ws, larghezze: list[float], raggruppa: bool) -> None:
    """Larghezze per colonna; con `raggruppa` le colonne consecutive uguali vanno in un solo elemento <col>
    (come scrive ExcelJS), altrimenti una per colonna (come SheetJS)."""
    i = 0
    while i < len(larghezze):
        j = i
        while raggruppa and j + 1 < len(larghezze) and larghezze[j + 1] == larghezze[i]:
            j += 1
        dim = ws.column_dimensions[openpyxl.utils.get_column_letter(i + 1)]
        dim.width, dim.min, dim.max = larghezze[i], i + 1, j + 1
        i = j + 1


def _cella(v: Any, vuoto_esplicito: bool = False) -> Any:
    """Valore di cella da JSON: testi, numeri e booleani; il resto resta vuoto. Con `vuoto_esplicito` il testo
    vuoto resta una cella di testo (ExcelJS), altrimenti la cella non si scrive (SheetJS)."""
    if v == "" and vuoto_esplicito:
        return VUOTO
    if isinstance(v, (str, int, float, bool)):
        return v
    return None


# ------------------------------------------------------------------ infrastruttura (SheetJS)

def _foglio_infrastruttura(dati: list) -> openpyxl.Workbook:
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Infrastructure"
    intestazioni = list(CAMPI_METAMODELLO)
    for r in dati:
        for k in r if isinstance(r, dict) else {}:
            if k not in intestazioni:
                intestazioni.append(k)
    ws.append(intestazioni)
    for r in dati:
        r = r if isinstance(r, dict) else {}
        ws.append([_cella(r.get(k)) for k in intestazioni])
    # { wch: 20 } di SheetJS: 20 caratteri più il margine, cioè 20.7109375 unità di Excel
    _larghezze(ws, [20.7109375] * len(CAMPI_METAMODELLO), raggruppa=False)
    return wb


@router.get("/excel/download")
async def modello_infrastruttura():
    return _xlsx(_foglio_infrastruttura(ESEMPIO), "infrastructure-template.xlsx")


@router.post("/excel/download")
async def esporta_infrastruttura(request: Request):
    try:
        corpo = await request.json()
        componenti = corpo.get("components") if isinstance(corpo, dict) else None
        dati = componenti if isinstance(componenti, list) and componenti else ESEMPIO
        return _xlsx(_foglio_infrastruttura(dati), "infrastructure-export.xlsx")
    except Exception as e:
        return json({"error": str(e) or "Unknown error"}, 500)


def _righe_foglio(contenuto: bytes) -> list[list[Any]]:
    """Righe del primo foglio (xlsx, xls o testo CSV), dalla prima cella usata, come `XLSX.read`."""
    if contenuto[:2] == b"PK":
        wb = openpyxl.load_workbook(io.BytesIO(contenuto), read_only=True, data_only=True)
        ws = wb.worksheets[0]
        righe = [list(r) for r in ws.iter_rows(values_only=True)]
        wb.close()
        return righe
    if contenuto[:8] == b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
        import xlrd

        foglio = xlrd.open_workbook(file_contents=contenuto).sheet_by_index(0)
        return [foglio.row_values(i) for i in range(foglio.nrows)]
    testo = contenuto.decode("utf-8-sig", errors="replace")
    return [list(r) for r in csv.reader(io.StringIO(testo))]


def _sheet_to_json(righe: list[list[Any]]) -> list[dict[str, Any]]:
    """`XLSX.utils.sheet_to_json`: la prima riga non vuota fa da intestazione, le righe vuote si saltano."""
    righe = [r for r in righe if any(v not in (None, "") for v in r)]
    if not righe:
        return []
    inizio = min((next(i for i, v in enumerate(r) if v not in (None, "")) for r in righe), default=0)
    intestazioni = []
    for i, v in enumerate(righe[0][inizio:]):
        nome = "__EMPTY" if v in (None, "") else stringa(v)
        while nome in intestazioni:
            nome += f"_{i}"
        intestazioni.append(nome)
    out = []
    for r in righe[1:]:
        out.append({h: v for h, v in zip(intestazioni, r[inizio:]) if v not in (None, "")})
    return [o for o in out if o]


def _testo_cella(v: Any) -> str:
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    if isinstance(v, datetime):
        return v.isoformat()
    return stringa(v).strip()


async def _file(request: Request) -> tuple[Any, str | None]:
    modulo = await request.form()
    f = modulo.get("file")
    return f, None


@router.post("/excel/upload")
async def importa_infrastruttura(request: Request):
    try:
        f, _ = await _file(request)
        if not f:
            return json({"error": "No file uploaded"}, 400)
        if not isinstance(f, UploadFile):
            raise TypeError("file.arrayBuffer is not a function")
        contenuto = await f.read(LIMITE_FILE + 1)
        if len(contenuto) > LIMITE_FILE:
            return json({"error": "File too large"}, 413)
        dati = _sheet_to_json(_righe_foglio(contenuto))
        if not dati:
            return json({"error": "No data found in Excel file"}, 400)
        componenti = [{k: (_testo_cella(r[k]) if vero(r.get(k)) else "") for k in CAMPI_METAMODELLO} for r in dati]
        validi = [c for c in componenti if c["ComponentID"]]
        if not validi:
            return json({"error": "No valid components found (ComponentID is required)"}, 400)
        return json({"success": True, "components": validi, "count": len(validi)})
    except Exception as e:
        return json({"error": str(e) or "Unknown error"}, 500)


# ------------------------------------------------------------------ context diagram (ExcelJS)

async def _foglio_interazioni(db: AsyncSession, interazioni: Any) -> Response:
    nomi = (await db.execute(select(Application.name).order_by(Application.id))).scalars().all()
    applicazioni = ["Client", *nomi]
    wb = openpyxl.Workbook()
    wb.properties.creator = "ARKimede Platform"
    ws = wb.active
    ws.title = "Context_Diagram_Interactions"
    ws.append([c for c, _ in COLONNE_INTERAZIONI])
    _larghezze(ws, [w for _, w in COLONNE_INTERAZIONI], raggruppa=True)
    for cella in ws[1]:
        cella.font = Font(bold=True, color="FFFFFFFF")
        cella.fill = PatternFill("solid", fgColor="FF4F46E5")
        cella.alignment = Alignment(horizontal="center", vertical="center")  # «middle» di ExcelJS
    ws.row_dimensions[1].height = 25

    elenco = interazioni if isinstance(interazioni, list) else []
    if elenco:
        for i in elenco:
            i = i if isinstance(i, dict) else {}
            ws.append([_cella(i.get(c), vuoto_esplicito=True) for c, _ in COLONNE_INTERAZIONI])
    else:
        ws.append([1, "Client", VUOTO, "Request", "Inbound", "Write", VUOTO])

    if isinstance(interazioni, list):  # con un valore che non è un elenco l'originale non aggiungeva convalide
        ultima = max(len(elenco) + 1, 100)
        for colonne, valori in (("B2:C", applicazioni), ("D2:D", TIPI_INTERAZIONE), ("E2:E", DIREZIONI),
                                ("F2:F", LETTURA_SCRITTURA)):
            dv = DataValidation(type="list", formula1=f'"{",".join(valori)}"', allow_blank=True)
            dv.add(f"{colonne}{ultima}")
            ws.add_data_validation(dv)

    bordo = Side(style="thin", color="FFE5E7EB")
    for riga in ws.iter_rows(min_row=2):
        for cella in riga:
            if cella.value is not None:
                cella.border = Border(top=bordo, left=bordo, bottom=bordo, right=bordo)

    if elenco:
        oggi = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        return _xlsx(wb, f"context-diagram-export-{oggi}.xlsx", virgolette=True)
    return _xlsx(wb, "context-diagram-template.xlsx", virgolette=True)


@router.get("/application/excel/download")
async def modello_interazioni(db: AsyncSession = Depends(get_db)):
    return await _foglio_interazioni(db, [])


@router.post("/application/excel/download")
async def esporta_interazioni(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        corpo = await request.json()
        if corpo is None:
            raise TypeError("body is null")
        interazioni = corpo.get("interactions") if isinstance(corpo, dict) else None
        if isinstance(interazioni, str) and interazioni:
            raise TypeError("interactions.forEach is not a function")
        return await _foglio_interazioni(db, interazioni if vero(interazioni) else [])
    except Exception:
        return Response("Error generating Excel", status_code=500, media_type="text/plain;charset=UTF-8")


@router.post("/application/excel/upload")
async def importa_interazioni(request: Request):
    try:
        f, _ = await _file(request)
        if not f:
            return json({"error": "No file provided"}, 400)
        if not isinstance(f, UploadFile):
            raise TypeError("file.arrayBuffer is not a function")
        contenuto = await f.read(LIMITE_FILE + 1)
        if len(contenuto) > LIMITE_FILE:
            return json({"error": "File too large"}, 413)
        wb = openpyxl.load_workbook(io.BytesIO(contenuto), read_only=True, data_only=True)
        if not wb.worksheets:
            return json({"error": "No worksheet found"}, 400)
        intestazioni: dict[str, int] = {}
        interazioni = []
        for n, riga in enumerate(wb.worksheets[0].iter_rows(values_only=True), start=1):
            if all(v in (None, "") for v in riga):
                continue  # ExcelJS eachRow salta le righe vuote
            if n == 1:
                for col, v in enumerate(riga, start=1):
                    if v is not None and v != "":
                        intestazioni[_testo_cella(v).lower()] = col
                continue

            def valore(chiave: str, riga=riga) -> str:
                col = intestazioni.get(chiave)
                if not col or col > len(riga) or riga[col - 1] is None:
                    return ""
                return _testo_cella(riga[col - 1])

            sorgente, destinazione = valore("source"), valore("target")
            if not sorgente or not destinazione:
                continue
            interazioni.append({
                "id": parse_int(valore("id")) or n - 1,
                "source": sorgente,
                "target": destinazione,
                "interaction": valore("interaction") or "Request",
                "direction": valore("direction") or "Outbound",
                "read_write": valore("read_write") or "Read",
                "description": valore("description") or "",
            })
        wb.close()
        return json({"interactions": interazioni, "message": f"Importate {len(interazioni)} interazioni"})
    except Exception:
        return JSONResponse({"error": "Failed to parse Excel file"}, status_code=500)
