"""Guided Trust Layer API. SIMULATED: no real money moves.

Run: cd backend && .venv/bin/uvicorn app.main:app --reload    Docs: http://localhost:8000/docs
"""
import os
import pathlib

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from sqlalchemy import text

from .db import Base, add_new_columns_and_indexes, engine, get_db
from .routers import auth, bank, customer, lock, intel, issuer, merchant, sandbox
from .security import security_middleware
from .upi import ParseError

Base.metadata.create_all(engine)  # shortcut: create_all instead of migrations; add Alembic before real data
add_new_columns_and_indexes()

app = FastAPI(title="Guided Trust Layer API (simulated)", version="2.0")
app.middleware("http")(security_middleware)
# The Android app's WebView serves the page from http://localhost on the phone and calls this API across the Wi-Fi.
# Auth is a Bearer header (no cookies), so no credentialed CORS is needed.
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("GTL_CORS", "http://localhost,https://localhost,capacitor://localhost").split(","),
                   allow_methods=["GET", "POST"], allow_headers=["Authorization", "Content-Type", "X-Sandbox-Token"])
for r in (auth, customer, lock, merchant, issuer, bank, intel, sandbox):
    app.include_router(r.router)


@app.exception_handler(ParseError)
def _parse_error(_, e: ParseError):
    return JSONResponse(status_code=400, content={"error": {"code": e.code, "detail": e.detail}})


@app.exception_handler(HTTPException)
def _http_error(_, e: HTTPException):
    code = e.detail.split(":")[0] if isinstance(e.detail, str) and ":" in e.detail else {401: "UNAUTHORIZED", 403: "FORBIDDEN", 404: "NOT_FOUND"}.get(e.status_code, "ERROR")
    return JSONResponse(status_code=e.status_code, content={"error": {"code": code, "detail": e.detail}})


@app.exception_handler(RequestValidationError)
def _validation(_, e: RequestValidationError):
    return JSONResponse(status_code=422, content={"error": {"code": "INVALID_INPUT",
                                                            "detail": "; ".join(f"{'.'.join(map(str, x['loc'][1:]))}: {x['msg']}" for x in e.errors())}})


@app.get("/api/health")
def health(db=Depends(get_db)):
    try:
        db.execute(text("select 1"))  # a host health check must see a dead database, not only a live process
    except Exception:
        return JSONResponse(status_code=503, content={"ok": False, "error": {"code": "DB_DOWN", "detail": "database unreachable"}})
    return {"ok": True, "simulated": True}


# One-service deploy (Render): serve the built web app from the same origin, so the browser needs no CORS. Mounted last.
_dist = pathlib.Path(__file__).resolve().parents[2] / "web" / "dist"
if _dist.is_dir():
    app.mount("/", StaticFiles(directory=_dist, html=True), name="web")
