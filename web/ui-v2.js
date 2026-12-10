/* ==========================================================================
   书匠 · ui-v2 交互增强（纯增量，不改 app.js 原有逻辑，无框架依赖）
   1. 移动端（<=900px）：body 加 v2-mobile，注入悬浮 AI 按钮，
      点击把右侧 AI 助手面板（.dock-main）以底部上滑 sheet 方式打开/关闭。
   2. 桌面端：注入「AI 助手」切换按钮，折叠/展开 .dock-main。
   3. 注册 Service Worker（PWA），仅在 http/https 且浏览器支持时。
   全部代码防御式编写：找不到元素就跳过，任何异常都不往外抛，
   保证不会影响原 app.js 的运行。
   ========================================================================== */
(function () {
  'use strict';

  var MOBILE_MAX = 900;

  function isMobile() {
    try { return window.matchMedia('(max-width: ' + MOBILE_MAX + 'px)').matches; }
    catch (e) { return window.innerWidth <= MOBILE_MAX; }
  }

  function init() {
    var body = document.body;
    if (!body) return;

    var dock = document.querySelector('.dock-main');

    /* --- 移动端标记：随窗口尺寸变化同步增减 --- */
    function syncMobileClass() {
      body.classList.toggle('v2-mobile', isMobile());
      if (!isMobile()) body.classList.remove('v2-sheet-open');
    }
    syncMobileClass();
    if (window.matchMedia) {
      var mq = window.matchMedia('(max-width: ' + MOBILE_MAX + 'px)');
      if (mq.addEventListener) mq.addEventListener('change', syncMobileClass);
      else if (mq.addListener) mq.addListener(syncMobileClass);
    }
    window.addEventListener('resize', syncMobileClass, { passive: true });

    /* --- .rail 配套 class：移动端底部导航由 CSS 媒体查询实现，
           这里只打一个标记，方便后续样式/脚本判断 --- */
    var rail = document.querySelector('.rail');
    if (rail) rail.classList.add('v2-rail');


    if (!dock) return; /* 没有 AI 面板，后面的按钮就不用注入了 */

    /* --- 移动端：遮罩 + 悬浮 AI 按钮 --- */
    var backdrop = document.createElement('div');
    backdrop.className = 'v2-sheet-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    body.appendChild(backdrop);
    backdrop.addEventListener('click', function () {
      body.classList.remove('v2-sheet-open');
    });

    var fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'v2-ai-fab';
    fab.textContent = 'AI 助手';
    fab.setAttribute('aria-label', '打开 AI 助手');
    fab.setAttribute('aria-expanded', 'false');
    body.appendChild(fab);
    fab.addEventListener('click', function () {
      var open = body.classList.toggle('v2-sheet-open');
      fab.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    /* Esc 关闭移动端 sheet */
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && body.classList.contains('v2-sheet-open')) {
        body.classList.remove('v2-sheet-open');
        fab.setAttribute('aria-expanded', 'false');
      }
    });

    /* --- 桌面端：AI 面板折叠/展开按钮 --- */
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'v2-dock-toggle';
    toggle.textContent = 'AI 助手';
    toggle.setAttribute('aria-label', '折叠或展开 AI 助手面板');
    toggle.setAttribute('aria-expanded', 'true');
    body.appendChild(toggle);
    toggle.addEventListener('click', function () {
      if (isMobile()) return; /* 移动端由悬浮按钮负责 */
      var collapsed = body.classList.toggle('v2-dock-collapsed');
      toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    });
  }

  /* --- Service Worker 注册（PWA app-shell 缓存） --- */
  function registerSW() {
    try {
      if (!('serviceWorker' in navigator)) return;
      if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
      navigator.serviceWorker.register('/sw.js').catch(function () { /* 注册失败不打扰用户 */ });
    } catch (e) { /* 忽略 */ }
  }

  try {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { try { init(); } catch (e) {} });
    } else {
      init();
    }
  } catch (e) { /* 忽略 */ }

  window.addEventListener('load', registerSW);
})();
