const C="lions-v1",A=["./","index.html","style.css","app.js","config.js"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(A))));
self.addEventListener("fetch",e=>{if(e.request.url.includes("supabase"))return;
e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))});
