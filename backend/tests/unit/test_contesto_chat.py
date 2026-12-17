"""Contesto della chat: farm classificate come nella mappa, relazioni del grafo in forma compatta."""
from types import SimpleNamespace

import pytest

from app.routers.assistenti import _sezione_relazioni, tipo_farm


def farm(name, Hosting=None, provider=None, location=None):
    return SimpleNamespace(name=name, Hosting=Hosting, provider=provider, location=location)


@pytest.mark.parametrize(("f", "atteso"), [
    (farm("OnPrem Physical Farm Rome", location="Rome-DC1"), "on-premise"),
    (farm("OnPrem VMware vSphere Cluster", location="Florence-DC1"), "on-premise"),
    (farm("AWS Private VPC eu-west-1", location="eu-west-1"), "cloud"),
    (farm("Azure Public West Europe", location="westeurope"), "cloud"),
    (farm("GCP Public Cloud europe-west4"), "cloud"),
    (farm("Hybrid Multi-Cloud Infrastructure", location="Multi-Region"), "ibrida"),
    (farm("Farm Roma", provider="Amazon Web Services"), "cloud"),
    (farm("Farm Milano", Hosting="On-Prem", provider="Azure Stack"), "on-premise"),  # Hosting dichiarato vince
    (farm("Farm Torino", Hosting="Public Cloud"), "cloud"),
    (farm("Data center Bari"), "on-premise"),
])
def test_tipo_farm(f, atteso):
    assert tipo_farm(f) == atteso


def test_sezione_relazioni_raggruppa_e_segnala_il_taglio():
    archi = [
        {"da_tipo": "applicazione", "da": "CRM", "relazione": "usa", "a_tipo": "tecnologia", "a": "Java"},
        {"da_tipo": "applicazione", "da": "CRM", "relazione": "usa", "a_tipo": "tecnologia", "a": "Oracle"},
        {"da_tipo": "farm", "da": "OnPrem Rome", "relazione": "ospita", "a_tipo": "applicazione", "a": "CRM"},
    ]
    testo = _sezione_relazioni(archi, 5)
    assert testo.splitlines() == [
        "- [applicazione] CRM — usa: Java (tecnologia), Oracle (tecnologia)",
        "- [farm] OnPrem Rome — ospita: CRM (applicazione)",
        "(mostrate 3 relazioni su 5)",
    ]
    assert _sezione_relazioni([], 0) == "Nessuna relazione registrata"
