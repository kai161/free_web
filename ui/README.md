# FreeTools 主站维护

根目录 HTML 为独立静态页面。子站沿用各自的资源和站点地图。

## 多语言版本

根目录为中文，`en/` 为英文。`es/` 和 `pt/` 分别提供西班牙语和葡萄牙语首页及部分工具。只有根首页自动识别语言。先读链接中的 `lang`，再读用户的 `squeeze_lang` 偏好，最后按浏览器主语言判断。工具直达链接始终保留链接指定的语言。四种语言共用收藏与最近使用记录。各语言首页只展示已有翻译的工具。

修改根目录页面或工具脚本后，同步更新 `scripts/en.json` 和 `scripts/build_english.py` 中的指南。执行以下命令生成静态英文页面、同步双向 hreflang 并校验站点地图。西语与葡语页面文案在 `scripts/locales.py`，控件文案在 `scripts/labels.tsv`，依次为英文、西语和葡语。构建时检查共享工具脚本中使用的翻译键。请勿单独修改生成的语言目录。

```powershell
python scripts/build_english.py
python generate_sitemap.py
python check_search.py
```

- site.css 定义主站配色、字体、导航、目录与响应式布局，公共导航由 nav.js 加载。
- workspace.css 和 workspace.js 为新增工具提供工作区、文件选择、状态提示和下载。data-page 指定工具。
- 空的 .ad-space 容器自动折叠。接入广告时在初始 HTML 中预置占位元素，避免广告加载后推动内容。
- Instrument Sans 使用 OFL 许可。pdf-lib 1.17.1 在选择拆分页文件或生成 PDF 时加载。diff 5.2.0 和 qrcodejs 1.0.0 仅在相关工具页加载。许可文件在同一目录。

修改 HTML 中的 Tailwind 类后在根目录运行以下 PowerShell 命令重新生成工具样式。

```powershell
"@tailwind base;@tailwind utilities;" | npx.cmd --yes tailwindcss@3.4.17 -i - --content "./*.html" --minify -o ui/utilities.css
```

## PDF 转图片

页面使用 PDF.js 6.5.438。选择文档后才加载 `ui/pdfjs/` 中的解析器，按需加载 CMap、标准字体和扫描图解码器。HTTP 环境通过 Web Worker 解析文件，直接打开本地 HTML 时在主线程解析。ZIP 导出使用 fflate 0.8.3。第三方许可随资源保存在同一目录。

逐页转换时，每张图片的最长边限制为 8192 像素，总像素不超过 1600 万。单批最多 10000 页，输出图片累计最多 256 MiB。超过限制时可下载已完成的页面，降低分辨率或分段继续。

仓库包含运行所需的静态资源，正常部署无需 npm。仅在更新依赖或运行浏览器测试时，才需要在项目根目录执行以下 PowerShell 命令。

```powershell
npm.cmd install --prefix .taste-skill/pdf-dev --ignore-scripts --no-fund --no-audit pdfjs-dist@6.5.438 fflate@0.8.3 esbuild@0.28.2 playwright-core@1.56.1
$env:NODE_PATH = (Resolve-Path .taste-skill/pdf-dev/node_modules).Path
node scripts/build-pdf-assets.cjs $env:NODE_PATH
node .taste-skill/pdf-dev/node_modules/playwright-core/cli.js install chromium
node scripts/test-pdf-to-image.cjs
node scripts/test-languages.cjs
```

测试使用临时回环 HTTP 服务和本地文件两种模式，生成三页 PDF，校验像素、旋转、页码、下载格式、ZIP 内容、错误恢复、取消操作及响应式布局。

## CSV 与 JSON 互转

中英文页面共用 `ui/csv-json.js`，根据页面语言显示控件。分隔符按首条记录中引号外的字符频次推断，最多检查前 65536 个字符，也可手动指定。CSV 和 TSV 下载带 UTF-8 BOM，JSON 下载不带 BOM。

语言测试可通过环境变量 `CHROME_PATH` 指定已安装的 Chrome。测试覆盖双语目录搜索、移动端布局、CSV 引号和换行、无表头 TSV、JSON 文件导入与下载内容。

## Google 收录准备

在根目录运行 `python generate_sitemap.py` 生成主站地图，然后运行 `python check_search.py` 本地检查标题、描述、规范链接、结构化数据语法及站内链接。

发布后可以在 [Search Console 站点地图](https://search.google.com/search-console/sitemaps?resource_id=sc-domain%3Afreetools.best) 提交 `https://www.freetools.best/sitemap.xml`。

也可以在本地终端设置短期 OAuth 令牌环境变量 `GSC_ACCESS_TOKEN`，运行 `python check_search.py --submit`。需要 [webmasters 权限](https://developers.google.com/webmaster-tools/v1/sitemaps/submit)。不要将令牌写入代码或静态资源。脚本确认线上和本地站点地图一致后才会向域名资源 `sc-domain:freetools.best` 发送提交请求。Google 决定是否收录各页面。

## 图片、文档与日常工具

- HEIC 解码使用 libheif-js 1.23.7 的 `libheif-wasm/libheif-bundle.js`，在选择文件后加载。源码及构建脚本见 [libheif-js](https://github.com/catdad-experiments/libheif-js) 和 [libheif](https://github.com/strukturag/libheif)。许可文件为 `libheif-js-LICENSE.txt` 和 `libheif-LICENSE.txt`。测试使用自行生成的 64 × 48 纯红色 HEIC 图片。
- JSON 转 YAML 使用 js-yaml 4.4.1 的 `dist/js-yaml.min.js`，许可见 `js-yaml-LICENSE.txt`。所有依赖均从本站加载。
- PDF 压缩复用 PDF.js 与 pdf-lib，逐页栅格化后写成 JPEG。适合扫描件，会失去原文件的文本层、表单和数字签名。图片批量压缩复用 fflate 导出 ZIP。两者的输入总量均限制为 128 MiB。
- 时区计算使用浏览器 Intl 时区数据。语言测试覆盖纽约夏令时开始和结束时的异常时间、时区交换、半小时时差、抽签去重、YAML 导出内容和媒体文件转换。

## 去背景、证件照和 Markdown

- 去背景采用 RGB 色差和四邻域连通判断。默认从边缘移除近似颜色，取消勾选可处理整张图。适用于纯色背景，不做人物识别。
- 证件照按每英寸 300 像素计算输出尺寸。实际打印需手动指定纸面尺寸。
- Markdown 编辑器使用本地 markdown-it 14.5.0（MIT，见 `markdown-it-LICENSE.txt`），禁用原始 HTML 和外部图片，草稿仅在当前页面内保留。
