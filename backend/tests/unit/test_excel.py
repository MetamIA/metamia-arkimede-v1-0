"""Fogli Excel senza database: modello dell'infrastruttura, lettura come SheetJS."""
import io

import openpyxl

from app.routers import excel


def test_modello_infrastruttura_con_colonne_extra_e_larghezze():
    wb = excel._foglio_infrastruttura([{"ComponentID": "INF-9", "RAM_GB": 16, "Extra": "x"}])
    ws = openpyxl.load_workbook(io.BytesIO(excel._salva(wb))).active
    righe = list(ws.iter_rows(values_only=True))
    assert righe[0][:3] == ("ComponentID", "ComponentType", "Name") and righe[0][-1] == "Extra"
    assert righe[1][0] == "INF-9" and righe[1][10] == 16 and righe[1][-1] == "x"
    assert round(ws.column_dimensions["A"].width) == 21 and round(ws.column_dimensions["R"].width) == 21


def test_sheet_to_json_salta_righe_vuote_e_converte_i_valori():
    righe = [[None, None], ["ComponentID", "RAM_GB"], [None, None], ["INF-1", 8.0], ["", None]]
    dati = excel._sheet_to_json(righe)
    assert dati == [{"ComponentID": "INF-1", "RAM_GB": 8.0}]
    assert excel._testo_cella(8.0) == "8" and excel._testo_cella(" a ") == "a"


def test_csv_letto_come_foglio():
    righe = excel._righe_foglio("ComponentID,Name\nINF-1,web\n".encode())
    assert excel._sheet_to_json(righe) == [{"ComponentID": "INF-1", "Name": "web"}]
