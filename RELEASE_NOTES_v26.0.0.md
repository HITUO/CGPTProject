# SKYBOUND 26.0.0 — 离线资源版

## 本次迭代

- 将 Three.js r160 从 jsDelivr CDN 下载并纳入仓库：`vendor/three.module.js`。
- 将 HTML import map 改为本地模块路径，启动时不再请求 CDN。
- 移除 Google Fonts 在线导入，界面改用系统字体栈。
- 核查项目运行文件：没有远程图片、在线纹理或远程图片标签；飞机、机场、地形、云雨、树木、灯光和仪表继续由程序生成。
- 加入 Three.js MIT 许可证文件。
- CI 新增离线依赖检查、远程 URL 检查和 Three.js 版本检查。

## 保留内容

全部既有飞行、训练、职业、天气、机场、战斗和记录器模式；纯键盘与鼠标操作不变。没有加入 ATC，也没有恢复双机编队任务。

## 使用说明

下载或克隆完整仓库后，使用 VS Code Live Server 或其他本地静态 HTTP 服务器打开 `index.html`。项目运行不需要外网；首次下载项目文件仍需要网络。当前不是自动缓存型 PWA。
