from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="BBGM Moneyball Sidecar")


class Health(BaseModel):
    ok: bool


@app.get("/healthz")
def healthz() -> Health:
    return Health(ok=True)
