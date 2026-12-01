// SalesIntel AI frontend logic
(function () {
  'use strict';

  const form = document.getElementById('research-form');
  const input = document.getElementById('company-input');
  const demoCheckbox = document.getElementById('demo-mode');
  const runButton = document.getElementById('run-button');
  const formError = document.getElementById('form-error');

  const statusCard = document.getElementById('status-card');
  const statusTitle = document.getElementById('status-title');
  const statusBadge = document.getElementById('status-badge');
  const statusSub = document.getElementById('status-sub');
  const spinner = document.getElementById('status-spinner');

  const result = document.getElementById('result');
  const reportBody = document.getElementById('report-body');
  const metaCompany = document.getElementById('meta-company');
  const metaWebsite = document.getElementById('meta-website');
  const metaStatus = document.getElementById('meta-status');
  const metaCost = document.getElementById('meta-cost');
  const metaCalls = document.getElementById('meta-calls');
  const warningsList = document.getElementById('warnings-list');
  const evidenceList = document.getElementById('evidence-list');

  function show(el) { el.classList.remove('hidden'); }
  function hide(el) { el.classList.add('hidden'); }

  function setBadge(el, text, cls) {
    el.textContent = text;
    el.className = 'badge' + (cls ? ' ' + cls : '');
  }

  // Very small, allow-list based Markdown renderer for the brief
  // (headings, bold, lists, paragraphs). Links/URLs never reach the report,
  // so we do not render raw HTML or anchors.
  function renderReport(markdown) {
    const esc = (s) => s
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    const inline = (s) => esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\[(\d+)\]/g, '<span class="evidence-id">[$1]</span>');

    const lines = markdown.split('\n');
    const out = [];
    let inList = false;
    let listTag = null;

    const closeList = () => { if (inList) { out.push(`</${listTag}>`); inList = false; } };

    for (const raw of lines) {
      const line = raw.trimEnd();
      if (!line.trim()) { closeList(); continue; }
      const h = line.match(/^(#{1,3})\s+(.*)$/);
      if (h) { closeList(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
      const ul = line.match(/^\s*[-*]\s+(.*)$/);
      const ol = line.match(/^\s*\d+\.\s+(.*)$/);
      if (ul || ol) {
        const tag = ul ? 'ul' : 'ol';
        if (!inList || listTag !== tag) { closeList(); out.push(`<${tag}>`); inList = true; listTag = tag; }
        out.push(`<li>${inline((ul || ol)[1])}</li>`);
        continue;
      }
      closeList();
      out.push(`<p>${inline(line)}</p>`);
    }
    closeList();
    return out.join('\n');
  }

  function renderResult(data) {
    metaCompany.textContent = data.company || '—';
    metaWebsite.textContent = data.website || 'not resolved';
    setBadge(metaStatus, data.status || 'unknown', data.status);
    metaCost.textContent = data.demo ? 'demo (no cost)' : '$' + (data.treg_cost_usd || 0).toFixed(6);
    const callCount = Array.isArray(data.calls) ? data.calls.length : 0;
    metaCalls.textContent = data.demo ? 'demo (no calls)' : String(callCount);

    warningsList.innerHTML = '';
    if (data.warnings && data.warnings.length) {
      for (const w of data.warnings) {
        const li = document.createElement('li');
        li.textContent = w;
        warningsList.appendChild(li);
      }
    } else {
      const li = document.createElement('li');
      li.textContent = 'No warnings.';
      li.className = 'no-items';
      warningsList.appendChild(li);
    }

    evidenceList.innerHTML = '';
    if (data.evidence && data.evidence.length) {
      for (const e of data.evidence) {
        const li = document.createElement('li');
        li.className = 'evidence-item';

        // header row — always visible, acts as toggle
        const header = document.createElement('button');
        header.className = 'evidence-header';
        header.setAttribute('aria-expanded', 'false');

        const arrow = document.createElement('span');
        arrow.className = 'evidence-arrow';
        arrow.textContent = '▶';

        const source = e.source || 'unknown source';
        const isUrl = /^https?:\/\//i.test(source);
        const labelWrap = document.createElement('span');
        labelWrap.className = 'evidence-label';

        const idSpan = document.createElement('span');
        idSpan.className = 'evidence-id';
        idSpan.textContent = '[' + e.id + '] ';
        labelWrap.appendChild(idSpan);

        if (isUrl) {
          const a = document.createElement('a');
          a.href = source;
          a.textContent = source;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.className = 'evidence-link';
          a.addEventListener('click', (ev) => ev.stopPropagation());
          labelWrap.appendChild(a);
        } else {
          labelWrap.appendChild(document.createTextNode(source));
        }

        header.appendChild(arrow);
        header.appendChild(labelWrap);

        // collapsible body with JSON data
        const body = document.createElement('div');
        body.className = 'evidence-body';
        body.hidden = true;

        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = JSON.stringify(e.data, null, 2);
        pre.appendChild(code);
        body.appendChild(pre);

        header.addEventListener('click', () => {
          const expanded = header.getAttribute('aria-expanded') === 'true';
          header.setAttribute('aria-expanded', String(!expanded));
          arrow.textContent = expanded ? '▶' : '▼';
          body.hidden = expanded;
        });

        li.appendChild(header);
        li.appendChild(body);
        evidenceList.appendChild(li);
      }
    } else {
      const li = document.createElement('li');
      li.textContent = 'No evidence collected.';
      li.className = 'no-items';
      evidenceList.appendChild(li);
    }

    if (data.report) {
      reportBody.innerHTML = renderReport(data.report);
    } else {
      reportBody.innerHTML = '<p class="report-empty">No report was generated. Check the warnings for details.</p>';
    }
    show(result);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    formError.textContent = '';
    hide(formError);

    const company = input.value.trim();
    if (company.length < 2) {
      formError.textContent = 'Enter a company name (at least 2 characters).';
      show(formError);
      return;
    }

    runButton.disabled = true;
    hide(result);
    statusTitle.textContent = 'Researching';
    statusSub.textContent = 'Running the research agents. This can take up to a minute.';
    setBadge(statusBadge, 'running', '');
    spinner.style.display = 'inline-block';
    show(statusCard);

    try {
      const response = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company, demo: demoCheckbox.checked }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.detail || ('Request failed with status ' + response.status));
      }

      spinner.style.display = 'none';
      statusTitle.textContent = 'Finished';
      setBadge(statusBadge, data.status, data.status);
      statusSub.textContent = data.demo
        ? 'Demo run completed using offline fixtures.'
        : 'Research run completed. See the brief and run details below.';
      renderResult(data);
    } catch (err) {
      spinner.style.display = 'none';
      statusTitle.textContent = 'Failed';
      setBadge(statusBadge, 'error', 'error');
      statusSub.textContent = '';
      formError.textContent = err.message || 'Something went wrong.';
      show(formError);
    } finally {
      runButton.disabled = false;
    }
  });
})();
