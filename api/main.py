import asyncio, contextlib, json
from urllib.parse import unquote
from fastapi import FastAPI, Request, HTTPException, Response
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from . import ingest as source


@contextlib.asynccontextmanager
async def lifespan(app):
    async def sweep():
        while True:
            await asyncio.sleep(60)
            source.purge()

    task = asyncio.create_task(sweep())
    yield
    task.cancel()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
slots = asyncio.Semaphore(3)


@app.middleware("http")
async def headers(request, call_next):
    if request.headers.get(
        "sec-fetch-site"
    ) == "cross-site" and request.url.path.startswith("/api/"):
        return Response(status_code=403)
    result = await call_next(request)
    result.headers.update(
        {
            "Cache-Control": (
                "no-store" if request.url.path.startswith("/api/") else "no-cache"
            ),
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
        }
    )
    return result


@app.post("/api/{action}")
async def endpoint(action: str, request: Request):
    token = request.headers.get("x-dataset", "")
    source.require(token and len(token) < 100, "Missing session.")
    async with slots:
        content = bytearray()
        async for block in request.stream():
            content.extend(block)
            source.require(
                len(content) <= (source.LIMIT if action == "upload" else 65536),
                "File or request exceeds the size limit.",
            )

        def process():
            if action == "upload":
                name = unquote(request.headers.get("x-name", ""))[:240]
                raw = bytes(content)
                return {**source.preview(name, raw), "token": source.store(name, raw)}
            if action == "delete":
                source.delete(token)
                return {"deleted": True}
            name, raw = source.fetch(token)
            try:
                params = json.loads(content or b"{}")
                sheet = int(params.get("sheet", 0))
                if action == "preview":
                    return source.preview(name, raw, sheet)
                from .analysis import dispatch

                return dispatch(
                    action, source.read(name, raw, sheet)[0], params, token == "demo"
                )
            except HTTPException:
                raise
            except Exception:
                raise HTTPException(
                    400, "Check your selected fields, data formats and filters."
                ) from None

        return await run_in_threadpool(process)


if (source.ROOT / "dist").exists():
    app.mount("/", StaticFiles(directory=source.ROOT / "dist", html=True))
