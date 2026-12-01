"""FastAPI app for SalesIntel AI.

Serves the single-page frontend and exposes the research API.
"""
import asyncio

from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from starlette.responses import FileResponse

from guardrails import valid_company
from graph import run_research

app = FastAPI(title='SalesIntel AI')
app.mount('/static', StaticFiles(directory='static'), name='static')


class ResearchRequest(BaseModel):
    company: str = Field(..., description='Company name to research')
    demo: bool = Field(False, description='Run in offline demo mode')


@app.get('/')
async def index():
    return FileResponse('template/index.html')


@app.post('/api/research')
async def research(request: ResearchRequest):
    try:
        company = valid_company(request.company)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    # run_research is synchronous (network + LLM calls); keep it off the event loop.
    try:
        result = await asyncio.to_thread(run_research, company, request.demo)
    except Exception as exc:  # unexpected backend failure, keep details off the browser
        raise HTTPException(status_code=502, detail=f'Research failed: {type(exc).__name__}')

    return JSONResponse({
        'company': result.get('company', company),
        'website': result.get('website', ''),
        'report': result.get('report', ''),
        'evidence': result.get('evidence', []),
        'warnings': result.get('warnings', []),
        'status': result.get('status', 'unknown'),
        'demo': result.get('demo', request.demo),
        'treg_cost_usd': round(result.get('treg_cost_usd', 0.0), 6),
        'calls': result.get('calls', []),
    })


@app.get('/api/health')
async def health():
    return {'status': 'ok'}
