/* COCINA: hace que la app abra sin internet y que se actualice sola cuando sale una versión nueva. Las cuentas no pasan por aquí. */
const APP = 'cocina-app', RAIZ = new URL('./', self.location).href, EXTRAS = ['manifest.json', 'icono-192.png', 'icono-512.png', 'icono-borde-512.png', 'icono-180.png'];

// Pide la página y confirma que de verdad es esta app, no el aviso de una red wifi
async function pedir() {
  const r = await fetch(RAIZ, { cache: 'no-cache' }); if (!r.ok || r.redirected) throw new Error('no-app');
  if (!(await r.clone().text()).includes('name="app-id" content="cocina"')) throw new Error('no-app'); return r;
}
const extras = c => Promise.all(EXTRAS.map(async x => { try { const r = await fetch(x, { cache: 'no-cache' }); if (r.ok) await c.put(new URL(x, RAIZ).href, r); } catch (e) {} }));
async function guardar(c, r) {
  const v = await c.match(RAIZ); if (v && (await v.text()) === (await r.clone().text())) return false;
  await c.put(RAIZ, r); await extras(c); return !!v;
}
const avisar = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(w => w.url.startsWith(RAIZ)).forEach(w => w.postMessage('version-nueva'));

self.addEventListener('install', ev => ev.waitUntil((async () => { const c = await caches.open(APP), n = await guardar(c, await pedir()); await extras(c); await self.skipWaiting(); if (n) await avisar(); })()));
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()));
self.addEventListener('fetch', ev => {
  const q = ev.request; if (q.method !== 'GET' || !q.url.startsWith(RAIZ)) return; const n = q.url.slice(RAIZ.length).split(/[?#]/)[0];
  if (q.mode === 'navigate' && (n === '' || n === 'index.html')) ev.respondWith(abrir(ev)); else if (EXTRAS.includes(n)) ev.respondWith(guardado(q.url));
});
// Abre al instante lo que ya está en el teléfono y, si hay internet, revisa si salió una versión nueva
async function abrir(ev) {
  const c = await caches.open(APP), g = await c.match(RAIZ);
  if (!g) { try { const r = await pedir(); await c.put(RAIZ, r.clone()); return r; } catch (e) { return fetch(ev.request); } }
  ev.waitUntil((async () => { try { if (await guardar(c, await pedir())) await avisar(); } catch (e) {} })()); return g;
}
async function guardado(u) { const c = await caches.open(APP), g = await c.match(u, { ignoreSearch: true }); if (g) return g; const r = await fetch(u); if (r.ok) await c.put(u, r.clone()); return r; }
