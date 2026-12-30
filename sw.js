// Network-only worker: never cache financial data or authentication.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(fetch(request).catch(error => {
    if (request.mode !== 'navigate') throw error;
    return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>连接中断 · OIKOS</title>
<style>
body{background:#f7f6ef;color:#103d34;font:16px/1.65 system-ui;margin:0;padding:8vh 6vw}
main{max-width:26rem;margin:auto}b{letter-spacing:.15em}h1{font-size:1.5rem}
a{display:inline-block;background:#103d34;color:white;padding:12px 24px;border-radius:10px}
a:focus-visible{outline:3px solid #916415;outline-offset:4px}
</style>
<main><b>OIKOS</b><h1>暂时无法连接</h1>
<p>请检查网络后重试。为保护隐私，离线时不显示财务记录。</p>
<a href="./">重新连接</a></main></html>`, {
      status: 503,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
        'Referrer-Policy': 'no-referrer'
      }
    });
  }));
});
