// Service worker: tiene una copia dell'app sul dispositivo, così si apre anche senza internet.
// Con la rete prende sempre la versione più recente della pagina; senza rete usa la copia salvata.
const C = 'menu-v2';
const CORE = ['./', './index.html', './icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function withTimeout(req, ms) {
  return new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error('timeout')), ms);
    fetch(req).then(r => { clearTimeout(t); ok(r); }, err => { clearTimeout(t); ko(err); });
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // La pagina: prima la rete (per gli aggiornamenti), se non c'è la copia salvata.
  if (req.mode === 'navigate') {
    e.respondWith(
      withTimeout(req, 4000)
        .then(res => {
          if (res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put('./index.html', cp)); }
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // Icona, caratteri e il resto: prima la copia salvata, intanto la aggiorna dalla rete.
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(C).then(c => c.put(req, cp)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
