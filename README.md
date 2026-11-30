# TINWeb

Tin 的双语个人网站和摄影作品集 Visions。直接打开 `index.html` 可预览，网站使用原生 HTML、CSS 和 JavaScript。

## 编辑内容

- `index.html` 包含首页、关于我、摄影入口、项目和联系信息。项目列表在 `#project-list` 下方。每个 `<li>` 是一条项目，复制或删除整块即可增减。项目链接写在 `href`，英文文案写在 `data-en`。
- `photography/index.html` 是摄影集入口。`photography/gallery.js` 管理 Orb、All 和灯箱，`photography/copy.js` 保存摄影作品的中文文案。
- `photography/ring/` 存放照片球缩略图，`photography/photos/` 存放作品预览和灯箱大图。`offline-orb.js` 和 `offline-preview.js` 提供本地文件模式所需的贴图数据。

## GitHub Pages

发布源选择 `main` 分支的 `/(root)`。`.nojekyll` 让 GitHub Pages 直接提供静态文件。此后更新 `main` 就会触发重新发布。
