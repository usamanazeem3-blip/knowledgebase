// Audits every published help center article (Freshdesk API v2) for broken links. Run it in a signed-in agent tab;
// it works in the background and leaves the results in window.__kbAudit.
// Checks: in-page anchors with no matching id/name, links to articles that are not published (draft/missing),
// links to category/folder pages (fallbacks for unresolved {{KEY}} links), and leftover {{...}} placeholders.
(() => {
  window.__kbAudit = { done: false, log: [], issues: [], count: 0 };
  const A = window.__kbAudit;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const get = async url => {
    for (let t = 0; t < 6; t++) {
      const r = await fetch(url, { credentials: 'include' });
      if (r.status === 429) { await sleep(5000 * (t + 1)); continue; }
      if (r.status === 404) return null;
      const tx = await r.text(); try { return JSON.parse(tx); } catch (e) { return null; }
    }
    return null;
  };
  const all100 = async base => { const out = []; for (let p = 1; p < 30; p++) { const j = await get(base + (base.includes('?') ? '&' : '?') + 'per_page=100&page=' + p); if (!Array.isArray(j) || !j.length) break; out.push(...j); if (j.length < 100) break; } return out; };
  (async () => {
    try {
      const cats = await all100('/api/v2/solutions/categories');
      const arts = [];
      for (const c of cats) {
        const fs = await all100('/api/v2/solutions/categories/' + c.id + '/folders');
        const all = [...fs];
        for (const f of fs) { const subs = await all100('/api/v2/solutions/folders/' + f.id + '/subfolders'); if (Array.isArray(subs)) all.push(...subs); }
        for (const f of all) {
          for (let p = 1; p < 20; p++) {
            const j = await get('/api/v2/solutions/folders/' + f.id + '/articles?per_page=100&page=' + p);
            if (!Array.isArray(j) || !j.length) break;
            j.forEach(a => arts.push({ id: a.id, title: a.title, status: a.status, cat: c.name, folder: f.name, fvis: f.visibility, html: a.description || '' }));
            if (j.length < 100) break;
          }
        }
      }
      const byId = new Map(arts.map(a => [String(a.id), a]));
      const pub = arts.filter(a => a.status === 2);
      A.count = pub.length; A.total = arts.length;
      const missing = new Map();
      for (const a of pub) {
        const d = new DOMParser().parseFromString(a.html, 'text/html');
        const ids = new Set([...d.querySelectorAll('[id],[name]')].flatMap(e => [e.id, e.getAttribute('name')]).filter(Boolean));
        const where = a.id + ' ' + a.title;
        if (/\{\{\w+:[\w-]+\}\}/.test(a.html)) A.issues.push({ type: 'placeholder', where, text: (a.html.match(/\{\{\w+:[\w-]+\}\}/g) || []).join(', ') });
        for (const l of d.querySelectorAll('a[href]')) {
          const h = l.getAttribute('href').trim(); const txt = l.textContent.trim().slice(0, 60);
          if (h.startsWith('#')) { const k = decodeURIComponent(h.slice(1)); if (k && !ids.has(k)) A.issues.push({ type: 'anchor', where, href: h, text: txt }); continue; }
          const m = h.match(/\/solutions\/articles\/(\d+)/);
          if (m) {
            const t = byId.get(m[1]);
            if (t) { if (t.status !== 2) A.issues.push({ type: 'draft-target', where, href: h, text: txt, target: t.id + ' ' + t.title }); }
            else missing.set(m[1], (missing.get(m[1]) || []).concat([{ where, href: h, text: txt }]));
            const hash = h.split('#')[1];
            if (hash && t) { const td = new DOMParser().parseFromString(t.html, 'text/html'); if (!td.getElementById(hash) && !td.querySelector('[name="' + hash + '"]')) A.issues.push({ type: 'remote-anchor', where, href: h, text: txt }); }
            continue;
          }
          if (/^https?:\/\/[\w.-]+\/support\/solutions\/(folders\/)?\d+\/?$/.test(h) || /^\/support\/solutions\/(folders\/)?\d+\/?$/.test(h)) A.issues.push({ type: 'category-link', where, href: h, text: txt });
        }
      }
      for (const [id, refs] of missing) {
        const t = await get('/api/v2/solutions/articles/' + id);
        for (const r of refs) A.issues.push({ type: t ? (t.status === 2 ? 'ok-elsewhere' : 'draft-target') : 'missing-target', ...r, target: t ? (t.id + ' ' + t.title) : id });
      }
      A.issues = A.issues.filter(i => i.type !== 'ok-elsewhere');
    } catch (e) { A.log.push(String(e)); }
    A.done = true;
  })();
  return 'started';
})()
