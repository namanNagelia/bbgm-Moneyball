from fastapi import FastAPI

app = FastAPI(title="BBGM Moneyball Sidecar")


@app.get("/healthz")
def healthz() -> dict:
    return {"ok": True}
