# Lyrain Lab

[博客首页](https://lyrain.cn/) · [文章](https://lyrain.cn/blog/) · [网盘](https://pan.lyrain.cn/)

全站使用 Fuyukawa Kagari。桌面端向下滚动展开名片，触屏设备直接显示名片。今日公告在手机上可手动打开。旧主题页面由 404 页引导至对应的根路径，保留查询参数和锚点。

## 部署

Node.js 24 下执行 `npm ci`、`npm run build`。推送到 main 后检查 GitHub Actions，若没有自动运行，可手动触发 Deploy Astro site to GitHub Pages。网盘独立部署，博客只提供链接。

![Fuyukawa Kagari 首页手账场景](./public/readme/fuyukawa-home.gif)

### 从手账开始，而不是从舞台开始

首页用大图 Hero、终端式打字副标题、头像和身份卡建立第一印象。日期、时间、本地信号、公告和 Tag Rain 让信息有了细微的生活感；Live2D 控制台、Yuimi Radio、樱花雨和小猪滚动条则把“个人主页”做得更像一个可停留的房间。

它的视觉语言偏向纸张与收藏：浅色手账背景上有粉色和浅蓝色的点缀，组件清晰而不过分侵占内容。Fuyukawa Kagari 更重视阅读、归档和日常更新的舒展感。

### 为长期记录准备的页面

Blog 使用时间线式归档，提供 Pagefind 搜索、标签与文章直链。Projects 是带技术线看板的项目陈列，可按类别筛选并展开细节；About 把资料、技术线、兴趣、XP、游戏和近况放进一份可慢慢补完的自我介绍。

![Fuyukawa Kagari 的归档与个人记录](./public/readme/fuyukawa-notes.gif)

Games 页面则以展示和介绍为主，保留游戏原作者、仓库与许可证信息，并明确站点只是个人展示与外链入口。这让主题的可爱外观之外，也有清晰、诚实的内容边界。

## 本地开发

**环境要求：** Node.js `24`（与 GitHub Pages 工作流一致）和 npm。

```bash
npm install
npm run dev
```

常用命令：

```bash
npm run dev       # 启动本地开发服务器
npm run test      # 运行静态回归测试
npm run build     # 生成资源并构建 dist/
npm run preview   # 预览构建产物
```

项目包含 `.npmrc`，默认使用 `https://registry.npmmirror.com/`。当前仓库已验证可在中文目录下构建；无需仅因为路径包含中文而迁移项目。

## 媒体资源

完整封面保留在 `public/blog-covers/`。构建会从已采用的 `cover-XX.webp` 生成适合缩略展示的 320、640、960px 版本，仅保留小于原尺寸且体积更小的候选；不会覆盖完整封面。首页和归档通过 `srcset` 按显示尺寸与设备像素密度选图，文章分享元数据仍使用完整封面。

```bash
npm run prepare:covers
```

替换完整封面后运行此命令，再提交生成的 `public/blog-covers/responsive/` 文件与 `src/core/content/responsive-covers.json`。候选文件名包含源文件及编码设置的哈希，不会让新图片沿用旧缓存地址；尚未进入清单的封面继续使用原图。`npm run build` 也会自动执行生成步骤。

已核实不再用于页面的封面 PNG/JPG 原件、旧人物图和生成候选列在 `scripts/lib/media-publish-policy.mjs`。构建仅从 `dist/` 排除这些明确列出的文件，保留 `public/` 原件；不会按“搜索不到引用”自动清理其他素材。若构建产物仍包含排除文件的文件名引用，构建会报错，需先核实引用或调整清单。动态拼接路径仍需要人工核对。

媒体处理前应备份原件。不要用全目录压缩替代逐项判断：首屏人物、透明边缘、文章文字截图、普通视频和滚动定位视频的质量与播放要求不同。修改媒体后，运行测试与构建，并核对真实展示效果；构建通过不等于视觉验收通过。

## 写一篇文章

在 `src/content/blog/` 下新建 `.md` 或 `.mdx` 文件即可。最小 frontmatter 如下：

```md
---
title: "文章标题"
description: "一句话摘要"
pubDate: 2026-08-18
tags: ["Astro", "Dev"]
category: "tech"
---

正文内容。
```

可选字段包括 `seoTitle`、`seoDescription`、`seoKeywords`、`updatedDate`、`cover` 与 `draft`。其中 `category` 可使用 `tech`、`anime` 或 `life`；`draft: true` 的文章不会进入正式文章列表。

## 许可证与素材

本仓库按内容类型分别授权，不能将代码许可证理解为全部素材的使用许可：

| 内容 | 许可范围 |
| --- | --- |
| 维护者有权授权的原创代码、主题样式、脚本、测试、配置和技术文档 | [MIT](LICENSE)，允许商业使用、修改和分发，须保留版权与许可声明 |
| `src/content/blog/` 中维护者有权授权的原创文章文字及其网站发布版本 | [CC BY-NC-SA 4.0](CONTENT_LICENSE.md)，署名、非商业性使用、分享改编时遵守相同方式共享条件 |
| 文章中的原创软件代码示例 | MIT，除非另有声明；第三方代码遵循原许可 |
| 图片、截图、插画、音视频、字体、角色美术及其他媒体 | 不自动适用上述许可，详见 [第三方素材说明](THIRD_PARTY_ASSETS.md) |

复用主题前，请替换未取得使用许可的素材，或独立取得相应授权。维护者不声称拥有第三方作品的版权，也不能通过本仓库许可证代其授权；素材可下载不等于可以自由转载或商用。第三方依赖与资源已有的许可和署名要求继续有效。

---

<div align="center">

**Yuimi Lab** · 让记录有内容，也让页面有自己的情绪和玩法。

</div>
