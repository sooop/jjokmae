// 쪽매 서비스 워커(static 빌드 전용). vite.config.ts 의 pwaPlugin 이 버전과 사전 저장 목록을 채워 sw.js 로 낸다.
// - 앱 셸(index.html·번들·아이콘)만 미리 저장한다. WASM(engines/)은 건드리지 않는다: BinarySource 가 SHA-256 검증과 IndexedDB 저장을 이미 한다.
// - 새 버전은 skipWaiting 하지 않는다. 열려 있는 화면이 지연 로드하는 청크(엔진 어댑터)가 새 버전에서 사라지므로,
//   모든 창이 닫힌 뒤 다음 실행부터 바뀐다.
const VERSION = '__VERSION__';
const CACHE = `jjokmae-shell-${VERSION}`;
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('jjokmae-shell-') && k !== CACHE).map((k) => caches.delete(k)))),
  );
});

const abs = (u) => new URL(u, self.registration.scope).href;
const SHELL = abs('./');
const KNOWN = new Set(PRECACHE.map(abs));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  url.search = '';
  url.hash = '';
  // 창 열기(이동 요청)는 쿼리·해시가 달라도 저장된 index.html 로 답한다(OS 의 '연결 프로그램' 실행 포함)
  const key = req.mode === 'navigate' ? SHELL : url.href;
  if (!KNOWN.has(key)) return;
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(key);
      if (hit) return hit;
      try {
        return await fetch(req);
      } catch (err) {
        if (req.mode === 'navigate') {
          const shell = await c.match(SHELL);
          if (shell) return shell;
        }
        throw err;
      }
    }),
  );
});
