# FreeTools 主站维护

根目录 HTML 为独立静态页面。子站沿用各自的资源和站点地图。

- site.css 定义主站配色、字体、导航、目录与响应式布局，公共导航由 nav.js 加载。
- workspace.css 和 workspace.js 为新增工具提供工作区、文件选择、状态提示和下载。data-page 指定工具。
- 空的 .ad-space 容器自动折叠。接入广告时在初始 HTML 中预置占位元素，避免广告加载后推动内容。
- Instrument Sans 使用 OFL 许可。pdf-lib 1.17.1 在选择拆分页文件或生成 PDF 时加载。diff 5.2.0 和 qrcodejs 1.0.0 仅在相关工具页加载。许可文件在同一目录。

修改 HTML 中的 Tailwind 类后在根目录运行以下 PowerShell 命令重新生成工具样式。

```powershell
"@tailwind base;@tailwind utilities;" | npx.cmd --yes tailwindcss@3.4.17 -i - --content "./*.html" --minify -o ui/utilities.css
```

## Google 收录准备

在根目录运行 `python generate_sitemap.py` 生成主站地图，然后运行 `python check_search.py` 本地检查标题、描述、规范链接、结构化数据语法及站内链接。

发布后可以在 [Search Console 站点地图](https://search.google.com/search-console/sitemaps?resource_id=sc-domain%3Afreetools.best) 提交 `https://freetools.best/sitemap.xml`。

也可以在本地终端设置短期 OAuth 令牌环境变量 `GSC_ACCESS_TOKEN`，运行 `python check_search.py --submit`。需要 [webmasters 权限](https://developers.google.com/webmaster-tools/v1/sitemaps/submit)。不要将令牌写入代码或静态资源。脚本确认线上和本地站点地图一致后才会向域名资源 `sc-domain:freetools.best` 发送提交请求。Google 决定是否收录各页面。
