// Safety net for the clean-up scripts: if a kb MutationObserver fires more than 300 times in 2 seconds
// (two scripts rewriting the same text back and forth), disconnect the kb observers and record what was changing.
(() => {
  if (window.__kbWatch) return 'watchdog already on';
  window.__kbWatch = { n: 0, t: Date.now(), tripped: null };
  setInterval(() => {
    const w = window.__kbWatch;
    if (w.n > 300 && !w.tripped) {
      w.tripped = (w.sample || []).join(' || ');
      ['__kbObs', '__kbCustObs', '__kbLeadObs'].forEach(k => { try { window[k] && window[k].disconnect(); } catch (e) {} });
    }
    w.n = 0;
  }, 2000);
  const Orig = window.MutationObserver;
  window.MutationObserver = function (cb) {
    return new Orig((recs, obs) => {
      const w = window.__kbWatch; w.n++;
      if (w.n > 250) w.sample = recs.slice(0, 4).map(r => r.type + ':' + String(r.target.nodeValue || (r.target.textContent || '').slice(0, 50)));
      return cb(recs, obs);
    });
  };
  window.MutationObserver.prototype = Orig.prototype;
  return 'watchdog on';
})()
