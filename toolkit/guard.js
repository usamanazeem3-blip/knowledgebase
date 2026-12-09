// Blocks every non-GET request from the page (display-only safety net) and logs what was blocked.
// window.__kbAllow: list of URL substrings for read-only POST queries that may pass (e.g. list searches).
(() => {
  if (window.__kbGuard) return 'guard already on; blocked so far: ' + JSON.stringify(window.__kbBlocked);
  window.__kbGuard = true; window.__kbBlocked = [];
  const open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) { this.__m = (m || 'GET').toUpperCase(); this.__u = u; return open.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function () {
    const ok = (window.__kbAllow || []).some(a => String(this.__u).indexOf(a) >= 0);
    if (!ok && this.__m !== 'GET' && this.__m !== 'HEAD' && this.__m !== 'OPTIONS') { window.__kbBlocked.push(this.__m + ' ' + this.__u); try { this.abort(); } catch (e) {} return; }
    return send.apply(this, arguments);
  };
  const f = window.fetch;
  window.fetch = function (input, init) {
    const m = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (m !== 'GET' && m !== 'HEAD') { window.__kbBlocked.push(m + ' ' + (input.url || input)); return Promise.reject(new Error('blocked by kb guard')); }
    return f.apply(this, arguments);
  };
  return 'guard on';
})()
