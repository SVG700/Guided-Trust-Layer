import pytest

from app.upi import ParseError, parse

CARPARK = ("upi://pay?pa=carpark.campus@demo&pn=Campus%20Car%20Park%20(demo)&mc=7523&mid=DEMOACQ01"
           "&msid=CARPARK01&mtid=GATE1&am=50.00&cu=INR&tn=Parking&mode=02&orgid=000000"
           "&sign=REVNTy1OT1QtQS1SRUFMLVNJR05BVFVSRQ==")


def test_genuine_carpark():
    p = parse(CARPARK)
    assert p.raw == CARPARK
    assert (p.pa, p.category, p.am_paise, p.msid) == ("carpark.campus@demo", "parking", 5000, "CARPARK01")
    assert (p.sign_status, p.mode_label) == ("present_format_valid", "Secure QR")


def test_minimal_static_qr():
    p = parse("upi://pay?pa=demokirana@demo&pn=Demo%20Kirana%20Stores")
    assert p.sign_status == "absent" and p.am_paise is None and p.category is None


def test_receive_lure():
    assert parse("upi://pay?pa=buyer.ravi@demo&am=2000.00&tn=Scan%20to%20receive%20payment").receive_lure


def test_sign_not_last_is_malformed():
    assert parse("upi://pay?pa=a.b@demo&sign=QUJD&am=1").sign_status == "present_malformed"


@pytest.mark.parametrize("raw,code", [
    ("upi://pay?pa=a@demo&pa=b@demo", "QR_INVALID"),
    ("upi://pay?pa=ab@demo&cu=USD", "QR_INVALID"),
    ("upi://pay?pa=ab@demo&am=-5", "QR_INVALID"),
    ("upi://pay?pa=ab@demo&am=0", "QR_INVALID"),
    ("upi://collect?pa=ab@demo", "QR_UNSUPPORTED"),
    ("https://evil.example/pay?pa=ab@demo", "QR_UNSUPPORTED"),
    ("upi://pay?pn=NoPayee", "QR_INVALID"),
])
def test_rejects(raw, code):
    with pytest.raises(ParseError) as e:
        parse(raw)
    assert e.value.code == code


def test_long_name_truncated():
    assert len(parse("upi://pay?pa=ab@demo&pn=" + "x" * 300).pn) == 99
