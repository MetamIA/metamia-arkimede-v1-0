from app.ai.prompt import CARTELLA, carica_prompt


def test_ogni_prompt_si_carica_e_conserva_le_graffe_letterali():
    sa = carica_prompt("solution_architect", campi="A, B", tipi="VM", layer="FE", cronologia="", componenti="",
                       richiesta="due web server")
    assert '"ComponentID": "INF-001"' in sa and "{{" not in sa and "<richiesta>\ndue web server\n</richiesta>" in sa
    cd = carica_prompt("context_diagram", applicazioni="Client, CRM", tipi="Request", direzioni="Inbound",
                       lettura_scrittura="Read", cronologia="", interazioni="", richiesta="x")
    assert '"interactions": [' in cd and "Client, CRM" in cd
    assert "DATI" in carica_prompt("chat_sistema", contesto="DATI")
    doc = carica_prompt("parse_documento", contesto="{}", documento="testo")
    assert "<document>\ntesto\n</document>" in doc and '"type": "application|technology|infrastructure"' in doc
    assert {p.stem for p in CARTELLA.glob("*.txt")} == {"chat_sistema", "context_diagram", "parse_documento",
                                                        "solution_architect"}
