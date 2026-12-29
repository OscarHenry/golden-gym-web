'use strict';

// Guarda la app en el navegador para que abra sin conexión.
//
// `tool/build_web.sh` sustituye la línea de abajo con la lista de archivos de la
// compilación. Sin sustituir (por ejemplo en `flutter run`) no guarda nada.
const PRECACHE = {"version":"db82fa30","files":["assets/AssetManifest.bin.e101134f.json","assets/AssetManifest.f1620d69.bin","assets/FontManifest.20d28006.json","assets/assets/brand/golden_gym_logo.ea2aa597.jpg","assets/fonts/MaterialIcons-Regular.7248427b.otf","assets/fonts/PlusJakartaSans-Bold.5f5342ef.ttf","assets/fonts/PlusJakartaSans-Medium.c77bab75.ttf","assets/fonts/PlusJakartaSans-Regular.bd6276d4.ttf","assets/fonts/PlusJakartaSans-SemiBold.65dbcedb.ttf","assets/fonts/fallback/Roboto-Regular.79e85140.ttf","assets/packages/cupertino_icons/assets/CupertinoIcons.9d8d1c5e.ttf","assets/packages/flutter_local_notifications_web/web/notifications_service_worker.1c31d184.js","assets/packages/material_ui/shaders/ink_sparkle.2dca5ab9.frag","assets/shaders/ink_sparkle.2dca5ab9.frag","assets/shaders/stretch_effect.ab412f07.frag","drift_worker.js","favicon.png","flutter.js","flutter_bootstrap.js","icons/Icon-192.png","icons/Icon-512.png","icons/Icon-maskable-192.png","icons/Icon-maskable-512.png","index.html","main.dart.9a7c2645.js","manifest.json","sqlite3.wasm"],"onDemand":["canvaskit/canvaskit.js","canvaskit/canvaskit.wasm","canvaskit/chromium/canvaskit.js","canvaskit/chromium/canvaskit.wasm","canvaskit/skwasm.js","canvaskit/skwasm.wasm","canvaskit/skwasm_heavy.js","canvaskit/skwasm_heavy.wasm","canvaskit/webparagraph/canvaskit.js","canvaskit/webparagraph/canvaskit.wasm","canvaskit/wimp.js","canvaskit/wimp.wasm"]};

const PREFIX = 'golden-gym-shell-';

// Otras apps pueden compartir el dominio: solo se toca lo propio.
const cacheName = () => PREFIX + PRECACHE.version;
const absolute = (path) => new URL(path, self.registration.scope).href;

self.addEventListener('install', (event) => {
  if (PRECACHE) event.waitUntil(install());
});

async function install() {
  const paths = [...PRECACHE.files];
  // De CanvasKit solo se descargan las variantes que este navegador ya usó.
  for (const path of PRECACHE.onDemand) {
    if (await caches.match(absolute(path))) paths.push(path);
  }
  const cache = await caches.open(cacheName());
  // `reload` evita que la caché HTTP entregue archivos de la versión anterior.
  await cache.addAll(
    paths.map((path) => new Request(absolute(path), { cache: 'reload' })),
  );
}

// Sin `skipWaiting`: una versión nueva espera a que se cierren las pestañas, para
// no mezclar archivos de dos compilaciones en una app abierta.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      if (!PRECACHE) return;
      for (const name of await caches.keys()) {
        if (name.startsWith(PREFIX) && name !== cacheName()) {
          await caches.delete(name);
        }
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Las llamadas al servidor van a otro dominio y nunca se guardan.
  if (!PRECACHE || request.method !== 'GET') return;
  if (!request.url.startsWith(self.registration.scope)) return;
  event.respondWith(respond(request));
});

async function respond(request) {
  const cache = await caches.open(cacheName());
  const key =
    request.mode === 'navigate' ? absolute('index.html') : request.url;
  return (await cache.match(key, { ignoreSearch: true })) ?? fetch(request);
}

// La página avisa de lo que cargó antes de que este worker la controlara.
self.addEventListener('message', (event) => {
  if (!PRECACHE || event.data?.type !== 'cache-used') return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName());
      for (const path of PRECACHE.onDemand) {
        const url = absolute(path);
        if (event.data.urls.includes(url) && !(await cache.match(url))) {
          await cache.add(url);
        }
      }
    })(),
  );
});
