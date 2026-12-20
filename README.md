# PC on iPhone — 官网（Astro）

[PC on iPhone](https://github.com/MaiHaobo/PC-on-iPhone/) 的官方网站，基于 **Astro 5** 静态构建，视觉为「静态壁纸 + 液态玻璃」。

🔗 线上地址：<https://maihaobo.github.io/PC-on-iPhone-Website/>

## 技术特点

- **Astro 组件化**：页面由 `src/components/pages/*.astro` 组合，中英文共用同一套组件，仅传入 `locale`。
- **液态玻璃**：`src/scripts/liquid-glass.js` 提供双后端折射——iOS / WebKit 走 `glisse-optics.js`（WebGL2），Chromium / Firefox 走 SVG 位移滤镜，壁纸为预调暗的静态图 `public/wallpaper-bg.webp`。
- **13 语言切换**：中文即时切换，英文跳转到 `/en-GB/`，其余语言由 `src/scripts/i18n-data.js` 提供词典。
- **URL 完全兼容**：`build.format: 'file'` 输出 `features.html` 等扁平文件，沿用旧站的所有链接。

## 页面

| 路径 | 内容 |
|---|---|
| `index.html` | 首屏、核心亮点、上手流程、结尾 CTA |
| `features.html` | 功能分组（输入 / 窗口 / 文件与外设） |
| `download.html` | 下载安装 |
| `install.html` | 详细安装教程 |
| `guide.html` | 详细使用教程 |
| `faq.html` | 常见问题 |
| `fandback.html` | 问题反馈 |
| `gallery.html` | 系统画廊 |
| `about.html` | 项目背景、技术栈、联系方式 |
| `en-GB/…` | 以上全部页面的英文版 |
| `404.html`、`en-GB/404.html` | 双语 404 |

## 本地开发

```bash
npm install
npm run dev      # http://localhost:4321/PC-on-iPhone-Website/
npm run build    # 产物输出到 dist/（含 postbuild：整理 en-GB/ 与 sitemap.xml）
npm run preview  # 预览构建结果
```

## 目录结构

```
src/
  data/        content.json（中英文文案）、meta.ts（各页标题/描述/导航文案）
  layouts/     BaseLayout.astro（壁纸、液态玻璃引擎、全站脚本）
  components/  Nav / Footer / CtaBand + pages/* 页面组件
  pages/       路由入口（zh 与 en-GB 各一组，仅包裹对应页面组件）
  scripts/     app.js、liquid-glass.js、i18n*.js
  styles/      global.css（设计变量、玻璃、组件、响应式）
  vendor/      liquid-glass-engine.js
public/        favicon、logo、截图、wallpaper-bg.webp、glisse-optics.js、robots.txt
scripts/       postbuild.mjs（移动 en-GB/index.html、生成 sitemap.xml）
```

## 部署

推送到 `main` 分支后，`.github/workflows/deploy.yml` 会自动执行 `npm ci && npm run build`，并把 `dist/` 发布到 GitHub Pages。

## 许可证

欢迎任何形式的贡献！如果发现 Bug 或有更好的优化方案，欢迎提交 Issue 或[点此反馈](https://maihaobo.github.io/PC-on-iPhone-Website/fandback.html)。
