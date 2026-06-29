from fastapi import FastAPI
from pydantic import BaseModel

from .archetype import router as archetype_router
from .project import router as project_router
from .synergy import router as synergy_router
from .value import router as value_router

app = FastAPI(title="BBGM Moneyball Sidecar")


class Health(BaseModel):
    ok: bool


@app.get("/healthz")
def healthz() -> Health:
    return Health(ok=True)


app.include_router(value_router)
app.include_router(archetype_router)
app.include_router(synergy_router)
app.include_router(project_router)
