# 备用站

主站仍由 GitHub Pages 发布。备用站 mirror.lyrain.cn 在同一个 Cloudflare 网络上独立存放静态文件，章节接口使用现有的 lyrain-library-reader 服务。两个域名分别使用浏览器本地存储，不要自动重定向读者。静态响应带有 noindex，站内规范链接指向主站。

## 同步

使用有部署权限的本地 Cloudflare 账号。仓库不保存凭据。以下命令从项目根目录执行，建议在主站构建成功后发布同一版本。

```sh
npm run build
node workers/mirror/stage.mjs
npx wrangler@4.177.0 deploy --config workers/mirror/wrangler.jsonc
```

发布后检查首页、书库、正文、搜索和 /post/。备用站的快照需要单独同步。若需回退，使用 Workers 部署历史恢复上个版本。修改壁纸原图后，运行 `node scripts/prepare-wallpapers.mjs` 并一并提交预览和适配图片。
