// Handlers de Web Push. NAO e um service worker registrado por conta propria:
// este arquivo e importado pelo service worker gerado pelo vite-plugin-pwa
// (workbox.importScripts em vite.config.ts), porque uma pagina so pode ter UM
// service worker controlando o escopo.
//
// Antes este arquivo se chamava public/sw.js e era sobrescrito no build: o
// workbox gera dist/sw.js com o mesmo nome, e o resultado publicado nao tinha
// nenhum handler de 'push' (medido: grep -c push dist/sw.js = 0). Ou seja,
// notificacao push nao chegava em producao.
//
// skipWaiting/clients.claim ficam com o workbox (registerType: "autoUpdate").
self.addEventListener("push", (event) => {
  let data = { title: "Loggi Flow", body: "", url: "/" };
  try {
    const payload = event.data ? event.data.json() : {};
    data = Object.assign({}, data, payload);
  } catch (_) {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/icon-192.svg",
      badge: "/icons/icon-192.svg",
      data: { url: data.url },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const c of clients) if ("focus" in c) return c.focus();
        if (self.clients.openWindow) return self.clients.openWindow(url);
      }),
  );
});
