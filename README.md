# SalesIntel AI — Automated Sales Research Briefs

A web app that researches any company and generates a structured sales brief using AI agents. Built with FastAPI, LangGraph, Google Gemini, and the Treg data API.

![Status](https://img.shields.io/badge/status-active-brightgreen)
![Python](https://img.shields.io/badge/python-3.12-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-teal)

---

## What it does

Type a company name and the app runs four AI agents in sequence:

| Agent | What it does |
|---|---|
| **Web research** | Searches the web and scrapes the company homepage |
| **Company intelligence** | Enriches with company-level data via Treg |
| **People research** | Finds key decision-makers at the company |
| **Report writer** | Synthesises evidence into a structured brief with citations |

The output is a sales brief with sections: Company Overview, Products & News, Key People, Sales Opportunities, and Sources — with all citations validated and contact details automatically redacted.

---

## Tech stack

- **Backend:** FastAPI + LangGraph (agent orchestration)
- **LLM:** Google Gemini (`gemini-3.5-flash-lite` by default)
- **Data:** [Treg](https://treg.to) — web search, page scraping, company enrichment, people search
- **Frontend:** Vanilla JS + CSS (dark theme, no framework)

---

## Project structure

```
AI-Sales-Research/
├── main.py          # FastAPI app — routes and API endpoint
├── graph.py         # LangGraph agent graph (supervisor + 4 agents)
├── guardrails.py    # Input validation, URL safety, evidence filtering, citation validation
├── treg_tools.py    # Treg API client with budget and call limits
├── requirements.txt
├── .env             # API keys (not committed)
├── static/
│   ├── script.js    # Frontend logic (fetch, accordion evidence, Markdown renderer)
│   └── style.css    # Dark theme UI
└── template/
    └── index.html   # Single-page app shell
```

---

## Setup

### 1. Clone and install

```bash
git clone https://github.com/YOUR_USERNAME/AI-Sales-Research.git
cd AI-Sales-Research
pip install -r requirements.txt
```

### 2. Configure environment

Create a `.env` file in the project root:

```env
TREG_API_KEY=your_treg_api_key
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
TREG_MAX_USD=0.20
```

- Get a **Treg API key** at [treg.to](https://treg.to)
- Get a **Gemini API key** at [aistudio.google.com/apikey](https://aistudio.google.com/apikey)

### 3. Run

```bash
uvicorn main:app --reload
```

Open [http://localhost:8000](http://localhost:8000)

---

## Usage

- Enter a company name (e.g. `Figma`, `HubSpot`, `Stripe`)
- Click **Research** — takes 20–60 seconds for a live run
- Check **Demo mode** to run offline with fixture data (no API calls, no cost)

---

## Guardrails

The app enforces several safety layers:

- **Input validation** — company name must be 2–100 characters, alphanumeric
- **URL safety** — only public HTTPS domains; blocks IPs, localhost, credentials
- **Evidence filtering** — emails and phone numbers are redacted before passing to the LLM
- **Citation validation** — every `[N]` citation in the report must map to a real evidence item
- **Cost control** — max 4 Treg calls and configurable USD budget per run (`TREG_MAX_USD`)
- **Execution control** — each agent runs at most once per research run

---

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `TREG_API_KEY` | Yes | — | Treg API key |
| `GEMINI_API_KEY` | Yes | — | Google Gemini API key |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model name |
| `TREG_MAX_USD` | No | `0.20` | Max spend per run in USD |
| `TREG_SEARCH_METHOD` | No | `POST` | HTTP method for Treg search |
| `TREG_SEARCH_BODY` | No | — | Custom request body template for search |
| `TREG_PEOPLE_METHOD` | No | `POST` | HTTP method for Treg people lookup |
| `TREG_PEOPLE_BODY` | No | — | Custom request body template for people |

---

## License

MIT
