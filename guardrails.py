"""Guardrails for SalesIntel AI.

Mirrors the guardrails in the architecture diagram:
  1. Input validation      -> valid_company()
  2. Website validation    -> safe_url(), same_site()
  3. Evidence filtering    -> public_data()
  4. Citation validation   -> validate_citations()
  5. Cost control          -> handled by Treg (budget + call limit in treg_tools.py)
  6. Execution control     -> RunGuard
"""
import ipaddress
import re
from urllib.parse import urlsplit


# 1. Input validation -------------------------------------------------------
def valid_company(name):
    name = (name or '').strip()
    if not 2 <= len(name) <= 100 or not re.fullmatch(r"[\w .,&'()\-+]+", name):
        raise ValueError('Enter a company name (2-100 characters).')
    return name


# 2. Website validation -----------------------------------------------------
def safe_url(url):
    """Only allow public https sites: no credentials, no IPs, no local hosts."""
    try:
        p = urlsplit(url)
        host = (p.hostname or '').lower()
        if p.scheme != 'https' or '.' not in host:
            return False
        if p.username or p.password:
            return False
        try:
            ipaddress.ip_address(host)
            return False  # raw IP addresses are blocked
        except ValueError:
            pass
        if host == 'localhost' or host.endswith(('.local', '.localhost', '.internal')):
            return False
        return True
    except (ValueError, TypeError):
        return False


def same_site(url, domain):
    """True if url is the company's domain or one of its subdomains."""
    host = (urlsplit(url).hostname or '').lower()
    domain = domain.lower().lstrip('.')
    return host == domain or host.endswith('.' + domain)


# 3. Evidence filtering -----------------------------------------------------
SENSITIVE_KEYS = ('email', 'phone', 'mobile', 'address')
EMAIL_RE = re.compile(r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}')
PHONE_RE = re.compile(r'\+?\d[\d\s().-]{8,}\d')


def public_data(value):
    """Remove common contact fields before passing evidence to the model."""
    if isinstance(value, dict):
        return {
            k: public_data(v)
            for k, v in value.items()
            if not any(s in k.lower() for s in SENSITIVE_KEYS)
        }
    if isinstance(value, list):
        return [public_data(v) for v in value[:15]]
    if isinstance(value, str):
        value = EMAIL_RE.sub('[redacted]', value)
        value = PHONE_RE.sub('[redacted]', value)
        return value[:10000]
    return value


# 4. Citation validation ----------------------------------------------------
def validate_citations(report_sources, evidence_urls):
    """Keep only sources that were really collected by the agents.

    report_sources: list of URLs the report writer cited
    evidence_urls:  URLs that appeared in Treg results
    Returns (valid_sources, dropped_sources).
    """
    allowed = {u.rstrip('/') for u in evidence_urls if safe_url(u)}
    valid, dropped = [], []
    for u in report_sources:
        (valid if u.rstrip('/') in allowed else dropped).append(u)
    return valid, dropped


# 5. Cost control -----------------------------------------------------------
# Implemented inside the Treg class (treg_tools.py): TREG_MAX_USD budget
# (default $0.20) and a limit of 4 Treg calls per research run.


# 6. Execution control ------------------------------------------------------
class RunGuard:
    """Stops the supervisor from looping: each agent may run once, up to max_steps."""

    def __init__(self, max_steps=6):
        self.max_steps = max_steps
        self.steps = 0
        self.ran = set()

    def allow(self, agent):
        if agent in self.ran or self.steps >= self.max_steps:
            raise RuntimeError(f'Execution limit reached before running {agent}')
        self.ran.add(agent)
        self.steps += 1