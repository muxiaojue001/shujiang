# 书匠 · 改版说明（基于 v1.0.40）

本次改版由用户授权，在原项目（MIT）基础上完成：前端 UI/交互重新设计 + Windows / Linux 双桌面端打包。原有功能、数据格式（`data/` 目录 JSON）和服务端接口一律未动，老数据直接可用。

## 补缺第 3 批（已执行，详见 GAP.md）
- 文风库：提取的文风可命名存入本机配置，跨作品选用一键写入，写下一本书不必重新提取

## 补缺第 2 批（已执行，详见 GAP.md）
- 全量自动备份：服务端每 24 小时导出全部作品到 data 同级 `shujiang-backups/`，保留 7 份，密钥不外带（单部作品的 10 分钟自动快照为原版已有）
- 检查结果存档对比：体检/交稿结果按作品存档，再次检查先给与上次的对比
- 更正：AI 月度预算护栏为原版已有功能，GAP 报告原判断有误，已在报告中更正
- 验证：lib-test 659 项、check-refs、regress 315 项全过；自动备份经起服务实测生成成功

## 补缺第 1 批（已执行，详见 GAP.md）
- PWA 图标补齐：新绘墨黑底白色「书」字图标（icon-192/512），manifest 登记 any + maskable，加 apple-touch-icon
- 朗读本章：编辑器「更多」菜单新增入口，浏览器内置语音朗读当前章（按句分段、再点停止），听着校对不花 token
- 验证：lib-test 659 项、check-refs、regress 315 项全过

## 功能精简 P0（已执行，详见 AUDIT.md）
- 检查中心：8 个并排入口收敛为三档——「快速检查」（本地校对+一致性+全书体检+交稿检查一次跑完）、「AI 深读」（责编评审+毒点+断章+敏感依次跑完）、「单项检查」（原 8 个入口收进折叠区，行为与程序化调用不变）
- 发布中心：上架资料新增「一键生成全部」，依次生成简介/卖点/标签/封面文案；已有内容的字段自动跳过不覆盖
- 验证：lib-test 659 项、check-refs、regress 315 项全过

## 功能精简 P2（已执行，详见 AUDIT.md）
- 删除无效设置「柔光玻璃浓度」；语义检索降级为设置页「数据」卡里的高级选项
- 服务端静态资源开 gzip（零依赖，Node 内置 zlib）：app.js 实测 912KB → 263KB
- 主题变量收敛约定：theme-v2.css 为唯一事实源（内联主题块保留为旧版兜底）
- 验证：lib-test 659 项、check-refs、regress 315 项全过

## 功能精简 P1（已执行，详见 AUDIT.md）
- 时间轴视图并入时间线页签（页内切换列表/时间轴两种视图），设定组页签 6 → 5
- 回收站统一入口：作品回收站可直达设定条目「最近删除」
- 搜索打通：书架筛选无结果时可带关键词直达全局检索
- 验证：lib-test 659 项、check-refs、regress 315 项全过

## 一、新前端 UI（web/）

新增文件（均为增量覆盖层，不改原 `app.js` 逻辑）：

- `web/theme-v2.css`：新视觉体系「Apple 设计语言」（v3，应用户要求由初版朱砂风改为苹果风）
  - 系统色：浅色 `#F5F5F7` 底 + 纯白卡片 + 系统蓝 `#0071E3`；深色 iOS 纯黑 `#000` + `#1C1C1E` 卡片 + 系统蓝 `#0A84FF`
  - 材质：顶栏/侧栏/AI 面板/移动端底部导航用毛玻璃（半透明 + `blur(20px) saturate(180%)`）
  - 字体：SF 栈优先（`-apple-system` / SF Pro），中文落 PingFang SC；正文写作字体保持原有
  - 形状：面板 20px 圆角、移动端 sheet 24px 圆角、按钮纯色平涂不用渐变、阴影极淡；正文编辑区居中限宽 780px（宽屏 820px、专注模式 840px）
  - 控件：按钮最小高 38px、按下缩放反馈、输入聚焦系统蓝描边 + 4px 柔光环
  - v4 精修（往 iOS 备忘录/图书收）：34px 大标题导航、主按钮改胶囊形、iOS 分段控件（灰槽白滑块）、章节分组列表、书架卡片悬停抬起、iOS 搜索栏、正文图书式阅读（17px / 1.95 行高）、macOS 式细滚动条
  - v5 高级感精修：主按钮黑白单色化（蓝只留给链接/选中/焦点）、双层柔光阴影 + 面板顶部 1px 高光、背景极淡氛围光、书名/章名/正文切衬线（Songti/思源宋体）、间距放大一档、书架封面卡 24px 圆角 + 柔和纵深、Apple 缓动曲线微动效
- `web/ui-v2.js`：增量交互增强（防御式写法，元素不存在自动跳过）
  - 桌面端：右下角「AI 助手」按钮可折叠/展开右侧 AI 面板
  - 移动端（≤900px）：注入悬浮「AI 助手」按钮，AI 面板变为底部上滑 sheet（80vh），点遮罩/Esc 关闭
  - 注册 Service Worker（仅 http/https 且浏览器支持时）
- `web/manifest.webmanifest` + `web/sw.js`：PWA 支持，应用外壳可缓存，`/api/` 不走缓存
- `web/index.html`：仅 4 处最小改动（viewport-fit、theme-color、引入 theme-v2.css / manifest / ui-v2.js）

移动端布局（theme-v2.css 的 ≤900px 媒体查询）：

- 左侧导航变底部 tab bar（含安全区 padding），顶栏压缩到 48px
- 工作台单列：章节列表在上（限高 34vh），编辑区在下占满；触控目标 ≥44px

## 二、Windows + Linux 桌面打包

- `electron-builder.yml` 新增 Linux 目标：AppImage（免安装）+ deb（Debian/Ubuntu 系）
- `package.json` 新增脚本：`dist:win`、`dist:linux`、`dist:all`（原 `dist` 保持 Windows 便携版不变）
- 数据目录解析与平台无关，Linux 下同样「程序旁 data/ 优先、只读回退系统目录」

本地打包：

```bash
npm ci --ignore-scripts
npx electron --version   # 补 Electron 运行时
npm run dist:win         # Windows 便携版 exe（需在 Windows 上执行）
npm run dist:linux       # AppImage + deb（需在 Linux 上执行）
```

CI 打包：`.github/workflows/build-desktop.yml` —— 把本项目推到 GitHub 后，推 `v*` 标签或在 Actions 页手动触发，即分别在 Windows / Ubuntu 机器上出包，产物在 Actions 附件里下载；推标签时绿色版 zip 也会一并生成。

## 三、验证结果

- `node dev/lib-test.mjs`：659 项通过 / 0 失败
- `node dev/check-refs.mjs`：全部通过
- 本地起服务（隔离数据目录）验证：`/`、`/theme-v2.css`、`/ui-v2.js`、`/manifest.webmanifest`、`/sw.js` 均返回 200

## 四、未包含

- 安卓原生包未包含在本版交付中。
- PWA 图标未加：`web/` 内无现成图片，把 192/512 PNG 放进 `web/` 后在 manifest 里补 `icons` 字段即可。
