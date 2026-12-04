from pydantic import BaseModel, ConfigDict

from .signing import load_or_create, sign


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields (e.g. lat/lon) are rejected, not ignored


def signed(result: dict) -> dict:
    """Every decision-bearing response is Ed25519-signed; the web app verifies it with a pinned key."""
    return {"result": result, "sig": sign(load_or_create("srv-1"), result), "key_id": "srv-1"}
