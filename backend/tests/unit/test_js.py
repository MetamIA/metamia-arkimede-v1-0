"""Semantica JavaScript riprodotta per la parità delle API (app/js.py)."""
import pytest

from app import js


def test_parse_int_e_parse_float_come_javascript():
    assert js.parse_int("12abc") == 12 and js.parse_int("  -7") == -7 and js.parse_int("0x1F") == 31
    assert js.parse_int("abc") is None and js.parse_int(None) is None and js.parse_int(3.9) == 3
    assert js.parse_float("0.75x") == 0.75 and js.parse_float(".5") == 0.5 and js.parse_float(True) is None


def test_verita_trim_e_null():
    assert [js.vero(v) for v in (None, False, 0, 0.0, "", [], {}, "0")] == [False] * 5 + [True] * 3
    assert js.trim_o_null("  a ") == "a" and js.trim_o_null("   ") is None and js.trim_o_null(None) is None
    with pytest.raises(TypeError):
        js.trim(5)
    assert js.o_null(0) is None and js.o_null("x") == "x"


def test_stringify_e_arrotondamento():
    assert js.stringify({"a": 1.0, "b": [2.5, None], "c": "è"}) == '{"a":1,"b":[2.5,null],"c":"è"}'
    assert js.arrotonda(0.5) == 1 and js.arrotonda(2.5) == 3 and js.arrotonda(-0.5) == 0
    assert js.stringa(16.0) == "16" and js.stringa([1, None, "a"]) == "1,,a"


def test_data_iso_con_millisecondi():
    d = js.adesso_iso()
    assert d.endswith("Z") and len(d) == 24 and js.data_js(d) is not None
