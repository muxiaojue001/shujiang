/* 书匠 · Service Worker（v2）
   只做 app-shell 缓存：静态外壳先缓存，运行时网络优先、失败回缓存。
   /api/ 一律直连网络，绝不缓存——作品数据和模型请求必须实时。 */
'use strict';

var CACHE = 'shujiang-shell-v12';
var SHELL = [
  '/',
  '/index.html',
  '/style.css',
  '/theme-v2.css',
  '/app.js',
  '/ui-v2.js',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png'
];

self.addEventListener('install', function (ev) {
  ev.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
      .catch(function () { /* 预缓存失败不阻塞安装 */ })
  );
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (ev) {
  var req = ev.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/api/') === 0) return; /* 接口不拦截 */

  /* 网络优先：拿到新版本就顺手更新缓存；断网时回缓存外壳 */
  ev.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('/index.html');
        return Response.error();
      });
    })
  );
});
