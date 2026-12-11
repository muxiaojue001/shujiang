// 书匠 · 桌面主进程（Electron）
// 单进程方案：直接在主进程里跑原有的零依赖本地服务端，再用窗口打开它。
// 不往安装目录写文件：数据默认跟本体走（可用 SHU_DATA_DIR 覆盖）。


import { app, BrowserWindow, Menu, dialog, shell } from 'electron';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolveDataDir } from './data-dir.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

process.env.SHU_NO_OPEN = '1';   // 浏览器别再弹了，窗口就是入口

// ---------------------------------------------------------------- 端口
// 找一个空闲端口交给服务端；它会以此端口监听并自动往后顺延（防冲突）。
function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

// ---------------------------------------------------------------- 单例
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(start).catch((err) => {
    console.error('[书匠] 启动失败：', err);
    app.quit();
  });
}

async function start() {
  try {
    // 数据目录：默认跟本体走（zip 解压目录 / 便携版 exe 旁边的 data/）；老用户不迁移
    const dataDir = resolveDataDir({ isPackaged: app.isPackaged, execPath: process.execPath, userDataPath: app.getPath('userData'), sourceRoot: ROOT });
    process.env.SHU_DATA_DIR = dataDir;
    const port = await getFreePort();
    process.env.SHU_PORT = String(port);
    process.env.SHU_BOUND_PORT = '';

    // 服务端从这一行起监听（import 即启动），WEB_DIR 指向随应用带走的 web/
    await import(pathToFileURL(path.join(ROOT, 'server', 'server.js')).href);

    // 端口被占时服务端会自动顺延；等它真正就绪，别用探测时的端口开窗口
    let boundPort = 0;
    for (let i = 0; i < 100; i += 1) {
      const v = Number(process.env.SHU_BOUND_PORT);
      if (Number.isInteger(v) && v > 0) { boundPort = v; break; }
      await new Promise((r) => setTimeout(r, 50));
    }
    if (!boundPort) throw new Error('本地服务没有就绪：端口被占用或启动失败');

    const url = `http://127.0.0.1:${boundPort}`;
    const isLocal = (target) => typeof target === 'string' && (target.startsWith(`${url}/`) || target === url || target.startsWith(`http://localhost:${boundPort}`));

    /* 窗口状态记忆：记住上次的大小/位置/最大化，下次打开原样恢复（存 userData，不进作品数据） */
    const stateFile = path.join(app.getPath('userData'), 'window-state.json');
    let saved = {};
    try { saved = JSON.parse(fs.readFileSync(stateFile, 'utf8')) || {}; } catch { saved = {}; }
    const sane = (v, min, max, dflt) => (Number.isFinite(v) && v >= min && v <= max ? Math.round(v) : dflt);

  const win = new BrowserWindow({
    width: sane(saved.width, 860, 7680, 1440),
    height: sane(saved.height, 600, 4320, 900),
    ...(Number.isFinite(saved.x) && Number.isFinite(saved.y) ? { x: Math.round(saved.x), y: Math.round(saved.y) } : {}),
    minWidth: 860,
    minHeight: 600,
    title: '书匠 · AI 长篇小说创作台',
    // 稳定性优先：窗口背板不透明（v1.0.17/18 亚克力透明材质在部分机型上糊白/合成失败）；
    // 颜色与新版浅色界面一致，启动不闪深色
    backgroundColor: '#f5f5f7',
    autoHideMenuBar: true,
    icon: path.join(ROOT, 'build', 'icon.png'),
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  if (saved.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());

  let saveTimer = null;
  const persistState = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        const b = win.getNormalBounds();
        fs.writeFileSync(stateFile, JSON.stringify({ ...b, maximized: win.isMaximized() }));
      } catch { /* 存不上不影响使用 */ }
    }, 400);
  };
  win.on('resize', persistState);
  win.on('move', persistState);
  win.on('maximize', persistState);
  win.on('unmaximize', persistState);

  /* 应用菜单（Alt 唤出）：打开数据目录 / 检查更新 / 关于 */
  const checkUpdate = async () => {
    try {
      const r = await fetch('https://api.github.com/repos/MistHowlJade/shujiang/releases/latest', {
        headers: { Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw new Error(`GitHub 返回 ${r.status}`);
      const j = await r.json();
      const latest = String(j.tag_name || '').replace(/^v/, '');
      const current = app.getVersion();
      const newer = (a, b) => {
        const pa = a.split('.').map(Number);
        const pb = b.split('.').map(Number);
        for (let i = 0; i < 3; i += 1) {
          if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
        }
        return false;
      };
      if (latest && newer(latest, current)) {
        const { response } = await dialog.showMessageBox(win, {
          type: 'info',
          message: `有新版本 v${latest}（当前 v${current}）`,
          detail: '去 GitHub 下载新版便携包，替换程序即可，data/ 数据不用动。',
          buttons: ['去下载', '以后再说'],
        });
        if (response === 0) shell.openExternal(j.html_url || 'https://github.com/MistHowlJade/shujiang/releases/latest');
      } else {
        dialog.showMessageBox(win, { type: 'info', message: `已是最新版本 v${current}` });
      }
    } catch (err) {
      dialog.showMessageBox(win, { type: 'warning', message: '检查更新失败', detail: `连不上 GitHub（${err.message}）。可以稍后再试，或直接去仓库 Releases 页看。` });
    }
  };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: '书匠',
      submenu: [
        { label: '打开数据目录', click: () => shell.openPath(dataDir) },
        { label: '检查更新…', click: checkUpdate },
        { type: 'separator' },
        { label: `关于书匠 v${app.getVersion()}`, click: () => dialog.showMessageBox(win, { type: 'info', message: '书匠 · AI 长篇小说创作台', detail: `版本 v${app.getVersion()}\n完全本地运行，作品与设定只存本机。` }) },
        { type: 'separator' },
        { role: 'quit', label: '退出' },
      ],
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' },
      ],
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '重新加载' },
        { role: 'togglefullscreen', label: '全屏' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { role: 'resetZoom', label: '实际大小' },
      ],
    },
  ]));

  // 只允许本应用域名内的导航（例如导出、打印稿这类整窗跳转）；外部链接交给系统浏览器
  win.webContents.on('will-navigate', (event, target) => {
    if (isLocal(target)) return;
    event.preventDefault();
    if (/^https?:\/\//.test(target)) shell.openExternal(target);
  });
  // 只有本应用域名的新窗口（打印稿 / PDF 预览页「在新标签打开」）才放行，且去掉菜单栏；
  // 外部链接在系统浏览器打开，不在应用内开窗
  win.webContents.setWindowOpenHandler(({ url: target }) => {
    if (!isLocal(target)) {
      if (/^https?:\/\//.test(target)) shell.openExternal(target);
      return { action: 'deny' };
    }
    return {
      action: 'allow',
      overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: '#f5f5f7' },
    };
  });

  // 渲染进程崩溃时自动重载，别留一个白屏让作者以为稿子没了
  win.webContents.on('render-process-gone', (_e, details) => {
    if (details.reason !== 'clean-exit') win.webContents.reload();
  });

    await win.loadURL(url);
  } catch (err) {
    // 交给外层的 whenReady().catch 统一报错并退出
    throw err;
  }
}

app.on('window-all-closed', () => {
  // 桌面应用的常规行为：关掉所有窗口就退出，不残留在托盘/后台
  app.quit();
});

