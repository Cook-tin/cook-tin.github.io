# TINWeb

Tin 的双语个人网站和摄影作品集 Visions。首页和摄影页是静态页面，分别用 Liquid Glass 切换语言和摄影视图。首页首次访问使用 Midnight 深色，太阳或月亮按钮可在 Midnight 和 Daylight 之间切换，并记住选择。Visions 固定为深色，返回时恢复首页主题。打开根目录的 `index.html` 即可本地预览。

## 发布到 GitHub Pages

将本目录的内容放在已有仓库的发布根目录，确保 `index.html`、`assets/`、`photography/`、`.github/` 和 `.nojekyll` 同级。保留仓库原有的 `.git` 目录。项目沿用 `main` 分支的 `/(root)` 发布配置。

两个页面共用已生成的 `assets/dock.js` 和 `assets/dock.css`。一并提交这两个文件和 `assets/dock-licenses.txt`，部署时无需安装 Node.js。不要提交 `node_modules/`。

## 修改内容

| 文件 | 用途 |
| --- | --- |
| `index.html`、`style.css` | 首页、语言按钮、滚轮菜单和各分区。项目列表位于 `#project-list`，英文文案写在 `data-en` 中。 |
| `language.js`、`language.css` | 两页共用的语言逻辑和首页原生按钮样式。语言优先级依次为网址中的 `?lang=zh` 或 `?lang=en`、手动保存的偏好、英文。 |
| `photography/index.html`、`photography/gallery.js` | 摄影页、Orb 照片球、All 索引、灯箱和作品信息。中文文案位于 `photography/copy.js`。 |
| `photography/ring/`、`photography/photos/` | 照片球贴图、作品预览和大图。更换图片时注意同步本地预览使用的 `offline-orb.js` 和 `offline-preview.js`。 |
| `_dock/dock.jsx`、`_dock/dock.css` | 首页「CN / EN」和摄影页「Orb / All」的共用组件与样式。WebGL2 不可用时保留原生按钮和链接。 |
| `theme.css`、`_dock/theme.js` | 首页主题配色、图标和 Sweep 切换动效。 |
| `passage.js`、`passage.css` | 首页与摄影页之间的照片环过渡。 |
| `_dock/components/liquid-glass/` | [Liquid Glass UI Tabs](https://liquidglass.onemorethink.dev/docs/tabs) 和 Sweep 原版组件。定制样式和行为在外层完成。 |

## 重新构建和测试

仅修改内容、图片或普通页面样式时无需构建。修改 `_dock/` 内组件后，在该目录使用 Node.js 24 执行以下命令。

```sh
npm ci
npm run build
npx playwright install chromium --no-shell
npx playwright install webkit
npm test
npm run test:theme
```

测试覆盖 Chrome 和移动 WebKit 中的语言记忆、菜单、摄影视图、历史记录、灯箱、返回首页及禁用 WebGL2 的回退。主题测试覆盖首次深色、双向切换、刷新记忆、摄影页往返和减少动态效果。默认从本地文件打开，设置 `SITE_URL` 可改用 HTTP 首页完整地址。设置 `SNAPSHOTS` 可将截图写入指定目录。
