// Optional companion to guard.js: lets read-only list/search POST requests through, but never anything that writes.
// Load this first, then guard.js. Edit ALLOW and DENY to match the product's API naming.
(() => {
  const ALLOW = ['/search', '/list', '/filter', '/get', '/available'];
  const DENY = ['save', 'add', 'update', 'delete', 'remove', 'create', 'insert', 'edit', 'pay', 'charge', 'refund',
    'void', 'send', 'cancel', 'book', 'process', 'upload', 'import', 'activate', 'toggle', 'assign', 'mark', 'connect',
    '/set', 'token', 'submit', 'sync', 'restore', 'change', 'reset', 'write', 'approve'];
  // guard.js calls some(cb) with cb(word) = "the request URL contains word". Try each word in lower and Capitalized
  // form so both /search and /Search, save and SaveItem are caught.
  const forms = w => { const i = w.startsWith('/') ? 1 : 0; return [w, w.slice(0, i) + w.charAt(i).toUpperCase() + w.slice(i + 1)]; };
  window.__kbAllow = {
    some: cb => ALLOW.some(a => forms(a).some(cb)) && !DENY.some(d => forms(d).some(cb))
  };
  return 'allow list on';
})();
