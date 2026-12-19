(() => {
  const { ALGOS, digest } = window.Hashing;
  const $ = (s) => document.querySelector(s);
  const enc = new TextEncoder();

  const els = {
    text: $('#text'), file: $('#file'), drop: $('#drop'), key: $('#key'),
    expected: $('#expected'), upper: $('#upper'), results: $('#results'), status: $('#status'),
    tabText: $('#tab-text'), tabFile: $('#tab-file'), paneText: $('#pane-text'), paneFile: $('#pane-file'),
  };

  let mode = 'text';
  let files = [];
  let runId = 0; // lets a newer run cancel an older one

  const fmtSize = (n) =>
    n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`;
  const clean = (s) => s.replace(/[\s:-]/g, '').toLowerCase();

  function fingerprint(hexStr) {
    const fp = document.createElement('div');
    fp.className = 'fp';
    fp.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 16; i++) {
      const a = parseInt(hexStr.substr(i * 2, 2), 16);
      const b = parseInt(hexStr.substr(i * 2 + 2, 2) || '0', 16);
      const c = document.createElement('i');
      c.style.background = `hsl(${Math.round((a / 256) * 360)} 60% ${38 + (b % 4) * 8}%)`;
      fp.append(c);
    }
    return fp;
  }

  async function copyText(text, btn) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const t = document.createElement('textarea');
      t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
    }
    const old = btn.textContent; btn.textContent = 'Copied';
    setTimeout(() => (btn.textContent = old), 1200);
  }

  function renderItem(label, meta, hashes) {
    const box = document.createElement('article');
    box.className = 'item';
    const h = document.createElement('h2');
    const l = document.createElement('span'); l.textContent = label;
    const m = document.createElement('span'); m.className = 'meta'; m.textContent = meta;
    h.append(l, m);
    box.append(h);
    for (const algo of ALGOS) {
      const value = els.upper.checked ? hashes[algo].toUpperCase() : hashes[algo];
      const row = document.createElement('div');
      row.className = 'row';
      row.dataset.hash = hashes[algo];
      const a = document.createElement('span'); a.className = 'algo'; a.textContent = algo;
      const v = document.createElement('code'); v.className = 'hash'; v.textContent = value;
      const b = document.createElement('button'); b.className = 'copy'; b.type = 'button';
      b.textContent = 'Copy'; b.setAttribute('aria-label', `Copy ${algo} hash`);
      b.addEventListener('click', () => copyText(value, b));
      row.append(a, v, fingerprint(hashes[algo]), b);
      box.append(row);
    }
    return box;
  }

  function applyCompare() {
    const want = clean(els.expected.value);
    const rows = els.results.querySelectorAll('.row');
    let hits = 0;
    rows.forEach((r) => {
      r.classList.remove('match', 'dim');
      if (!want) return;
      if (r.dataset.hash === want) { r.classList.add('match'); hits++; } else r.classList.add('dim');
    });
    els.status.className = 'status';
    if (!want || !rows.length) return;
    if (hits) { els.status.textContent = 'Match: the hash is identical.'; els.status.classList.add('ok'); }
    else { els.status.textContent = 'No match. The hash differs from every algorithm shown.'; els.status.classList.add('bad'); }
  }

  async function hashAll(bytes, key) {
    const out = {};
    for (const a of ALGOS) out[a] = await digest(a, bytes, key);
    return out;
  }

  async function run() {
    const id = ++runId;
    const key = els.key.value ? enc.encode(els.key.value) : null;
    const suffix = key ? 'HMAC with your key' : 'plain hash';
    els.status.className = 'status'; els.status.textContent = '';
    try {
      if (mode === 'text') {
        const bytes = enc.encode(els.text.value);
        const hashes = await hashAll(bytes, key);
        if (id !== runId) return;
        els.results.replaceChildren(renderItem('Text', `${bytes.length} bytes · ${suffix}`, hashes));
      } else {
        if (!files.length) {
          els.results.replaceChildren(Object.assign(document.createElement('p'), { className: 'empty', textContent: 'Choose or drop files to see their hashes.' }));
          return;
        }
        els.results.replaceChildren();
        for (const f of files) {
          els.status.textContent = `Hashing ${f.name}…`;
          const bytes = new Uint8Array(await f.arrayBuffer());
          const hashes = await hashAll(bytes, key);
          if (id !== runId) return;
          els.results.append(renderItem(f.name, `${fmtSize(f.size)} · ${suffix}`, hashes));
        }
        els.status.textContent = '';
      }
      applyCompare();
    } catch (err) {
      els.status.className = 'status bad';
      els.status.textContent = err.name === 'NotReadableError' || err.name === 'RangeError'
        ? 'This file is too large to read in the browser. Try a smaller file.'
        : err.message;
    }
  }

  function setMode(m) {
    mode = m;
    const isText = m === 'text';
    els.tabText.setAttribute('aria-selected', isText);
    els.tabFile.setAttribute('aria-selected', !isText);
    els.paneText.hidden = !isText;
    els.paneFile.hidden = isText;
    run();
  }

  els.tabText.addEventListener('click', () => setMode('text'));
  els.tabFile.addEventListener('click', () => setMode('file'));
  els.text.addEventListener('input', run);
  els.key.addEventListener('input', run);
  els.upper.addEventListener('change', run);
  els.expected.addEventListener('input', applyCompare);

  els.file.addEventListener('change', () => { files = [...els.file.files]; run(); });
  ['dragenter', 'dragover'].forEach((ev) =>
    els.drop.addEventListener(ev, (e) => { e.preventDefault(); els.drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) =>
    els.drop.addEventListener(ev, (e) => { e.preventDefault(); els.drop.classList.remove('over'); }));
  els.drop.addEventListener('drop', (e) => { files = [...e.dataTransfer.files]; run(); });

  run();

  // --- Wordlist lookup: hash every word in an uploaded file, compare to a target hash. ---
  const crack = {
    hash: $('#crackHash'), algo: $('#crackAlgo'), drop: $('#wordlistDrop'), file: $('#wordlistFile'),
    start: $('#crackStart'), stop: $('#crackStop'), count: $('#crackCount'), status: $('#crackStatus'),
  };
  let wordlist = [];
  let running = false;

  function updateStartEnabled() {
    crack.start.disabled = !(wordlist.length && clean(crack.hash.value));
  }

  function loadWordlist(file) {
    if (!file) return;
    crack.count.textContent = 'Reading file…';
    const reader = new FileReader();
    reader.onload = () => {
      wordlist = reader.result.split(/\r?\n/).map((w) => w.trim()).filter(Boolean);
      crack.count.textContent = `${wordlist.length.toLocaleString()} word${wordlist.length === 1 ? '' : 's'} loaded`;
      updateStartEnabled();
    };
    reader.onerror = () => { crack.count.textContent = 'Could not read that file.'; };
    reader.readAsText(file);
  }

  crack.file.addEventListener('change', () => loadWordlist(crack.file.files[0]));
  ['dragenter', 'dragover'].forEach((ev) =>
    crack.drop.addEventListener(ev, (e) => { e.preventDefault(); crack.drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) =>
    crack.drop.addEventListener(ev, (e) => { e.preventDefault(); crack.drop.classList.remove('over'); }));
  crack.drop.addEventListener('drop', (e) => loadWordlist(e.dataTransfer.files[0]));
  crack.hash.addEventListener('input', updateStartEnabled);

  crack.stop.addEventListener('click', () => { running = false; });

  crack.start.addEventListener('click', async () => {
    const target = clean(crack.hash.value);
    const algos = crack.algo.value === 'ALL' ? ALGOS : [crack.algo.value];
    running = true;
    crack.start.hidden = true; crack.stop.hidden = false;
    crack.status.className = 'status';
    crack.status.textContent = '';

    const CHUNK = 200;
    let checked = 0;
    let match = null;
    for (let i = 0; i < wordlist.length && running; i += CHUNK) {
      const slice = wordlist.slice(i, i + CHUNK);
      for (const word of slice) {
        const bytes = enc.encode(word);
        for (const a of algos) {
          if (await digest(a, bytes) === target) { match = { word, algo: a }; break; }
        }
        if (match) break;
      }
      checked += slice.length;
      if (!match) {
        crack.count.textContent = `Checked ${checked.toLocaleString()} / ${wordlist.length.toLocaleString()} words…`;
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    crack.start.hidden = false; crack.stop.hidden = true;
    if (match) {
      crack.status.className = 'status ok';
      crack.status.textContent = `Found it: "${match.word}" (${match.algo})`;
    } else if (running) {
      crack.status.className = 'status bad';
      crack.status.textContent = 'No word in the list produced that hash.';
    } else {
      crack.status.className = 'status';
      crack.status.textContent = `Stopped after checking ${checked.toLocaleString()} words.`;
    }
  });
})();
