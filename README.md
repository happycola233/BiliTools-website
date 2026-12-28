# BiliTools 静态网站

面向使用者的功能介绍、真实界面展示与 APK 下载入口，提供简体中文（`/`）与英文（`/en/`）两个版本。网站采用原生 HTML / CSS / JavaScript，Vite 只负责开发服务和静态构建，不需要后端。下载区从 GitHub Releases API 获取最新正式版，默认从 GitHub 下载安装包，国内备用线路由用户手动选择。

## 开发与构建

需要 Node.js 22.12+（或更新的 LTS）。在本目录运行：

```sh
# 安装依赖
npm install

# 编译生产版本，输出到 dist/（含 dist/index.html 与 dist/en/index.html）
npm run build

# 启动开发服务，绑定 0.0.0.0；英文页位于 /en/
npm run dev

# 本地预览已编译的 dist/
npm run preview
```

正式构建后的资源完整性校验及测试：

```sh
npm run check
npm test
```

`dist/` 是完整的静态网站，可部署到 GitHub Pages、Cloudflare Pages 或其他静态托管服务。资源使用相对路径，支持根目录及项目子路径。`dist/` 与 `node_modules/` 不纳入版本控制。

## 多语言

- **单一模板**：根目录 `index.html` 是唯一的页面模板，文案写成 `{{key}}` 占位符。`scripts/i18n-pages.mjs` 中的 Vite 插件在开发与构建时按 `src/locales/zh-CN.json`、`src/locales/en.json` 渲染出两个完整的静态页面；`en/index.html` 只是英文页的入口占位文件。两种语言首屏不闪烁，关闭 JavaScript 也能阅读和下载。
- **文案约定**：页面文案只允许不带属性的行内标签（如 `<br>`），插件统一转义双引号，可安全放入属性值。缺少任何文案时构建直接失败，不会把占位符发布出去。`app` 分组是脚本使用的运行时文案（主题按钮、发行版状态、配色预览等），通过 `src/i18n.js` 读取，`{name}` 形式的参数由调用方替换；页面文案不进入脚本包。
- **资源路径**：模板中的资源一律写根路径（如 `/assets/icons.svg#check`），Vite 构建时按页面位置改写为 `./assets/…` 或 `../assets/…`。脚本不拼接资源地址，需要切换的图标都预先写在 HTML 中。
- **语言切换**：顶栏按钮链接到另一语言的同一页面并保留当前锚点，选择保存在 `localStorage`。浏览器首选语言与页面不一致且从未选择过时，提示条（宽屏位于左下角，窄屏位于底部居中）用对方语言提示可切换版本；关闭即视为留在当前语言。不做自动跳转，避免影响搜索引擎收录各语言页面。
- **新增文案**：两个语言文件必须有完全相同的键，`npm test` 会校验键集合、运行时参数与模板渲染结果。

## 搜索与分享

- `scripts/i18n-pages.mjs` 中的 `PAGES` 定义两个页面的正式网址。每页分别生成规范链接、双向语言链接、Open Graph 和 SoftwareApplication 数据，默认语言为简体中文。页面标题来自各语言的 `meta.title`，与首屏标语独立。
- 两张分享图 `public/assets/share-{zh,en}.png` 为 1200 × 630，使用对应语言的应用截图。更换首屏素材时一并检查分享图。
- `npm run assets` 从 192px 应用图标的中心取 120px 方形区域，生成 48px 的 `public/favicon.ico`。标签页图标单独留白，顶栏、下载区和页脚仍用完整的 `assets/icon.png`。更新 favicon 后同步调整 `index.html` 里的版本参数，避免浏览器继续使用旧缓存。
- 迁移正式域名时，同步更新 `PAGES`、`public/robots.txt` 和 `public/sitemap.xml`。本地预览仍指向正式网址。`npm run check` 会核对构建结果中的链接、语言、结构化数据、站点地图与图片尺寸。

## 内容与资源维护

- `index.html`：页面模板，包括顶栏、首屏、功能卡片、界面展示、配色预览、下载、问答与页脚。核心内容直接存在于 HTML 中。
- `src/locales/`：中英文文案。
- `src/styles.css`：设计令牌（App 默认配色「蓝紫」的 Surface 层次、配色填充色与 Expressive 动效曲线）、明暗语义色与响应式布局。
- `src/main.js`：组装各模块，负责明暗偏好与导航高亮。外观预览归在「界面」下，回到首屏时清除高亮。首次跟随系统，手动选择只保存到当前浏览器；存储不可用时切换仍然有效。
- `src/showcase.js`：界面展示，采用焦点轮播。当前界面居中放大，两侧各显示一张相邻截图，首尾相接。左右按钮、界面标签、横向轻扫与方向键都能切换。点击两侧截图切换过去，点击中间截图放大查看。截图是中等尺寸、移动距离较长的元素，位置与缩放使用 MotionScheme.expressive() 的 DefaultSpatial 弹簧（阻尼 0.8、刚度 380，落位时只轻微回弹），透明度与说明文字使用 DefaultEffects；前后层级随位置过渡，两张截图交错到一半时才交换。按钮组、展开项圆角等小元素才使用 FastSpatial。未加载脚本时退化为可横向滚动的截图列表。
- `src/screenshot-viewer.js`：原生 dialog 放大查看，始终加载原图；关闭后展示区停在最后查看的界面。
- `src/expressive-buttons.js`：Expressive 交互反馈。鼠标悬停时圆角收紧；按下时保持悬停的形状，连接式按钮组向两侧挤压，并从按下位置播放水波纹（参数沿用 Compose RippleAnimation）。触摸没有悬停，按下即形变、挤压并播放水波纹；键盘 Enter / Space 从中心播放水波纹。水波纹的半径跟随所在表面的实时尺寸，按钮按下变宽或问答展开变高时仍铺满到边缘；表面默认是控件自身，也可以用 `data-ripple-surface` 指定控件内的一部分（色块）或包住控件的容器（问答整项）。
- `src/faq.js` 与 `src/spring.js`：问答展开与收起复刻 Compose AnimatedVisibility 的 expandVertically + fadeIn。`spring.js` 把 MotionScheme.expressive() 的弹簧参数（如 defaultSpatial：阻尼 0.8、刚度 380）换算成 Web Animations 的 `linear()` 缓动与时长；列表项的圆角与间距同时随弹簧过渡。
- `src/downloads.js`：发行版状态、安装包选择与直链切换，默认选中 `arm64-v8a`，日期与字节数按页面语言显示。
- `src/download-mascot.js`：下载区小电视的点击弹跳，沿用 App 关于页的动效节奏；九瓣底座独立旋转，离屏时暂停，遵循系统的减少动态效果偏好。
- `src/split-button.js`：分体按钮的原生弹出菜单，负责菜单定位、焦点和方向键导航。
- `src/palette-preview.js`：下载与导出预览面板，点选色块会改变预览面板的配色，外层背景跟随网页主题。色块选中、悬停或按下时变为九瓣饼干形。英文色名较长，预览区宽度不足 476px 时分三行显示。明暗按钮只切换局部预览。预览中的输出类型支持点击、方向键和 Home / End，按压时展开并改变圆角，选择后更新格式说明。配色与卡片层次来自 App。
- `src/palette-celebration.js`：预览下载按钮触发与当前配色呼应的全屏彩带，使用 `canvas-confetti` 模拟纸带翻转和下落；Canvas 位于平滑滚动容器外，不拦截操作。连点重新播放，结束、Escape、切换后台或减少动态效果时清理；减少动态效果时仅显示文字反馈。
- `src/palettes.json`：Android 十三套主题的颜色角色快照。修改 App 配色后运行 `npm run palettes` 同步，也可通过 `npm run palettes -- <Android 项目根目录>` 指定位置；网站构建直接使用快照。
- `src/releases.js` 负责校验 GitHub 发行版、生成同版本的两条下载地址、检查备用文件大小，以及格式化日期和文件大小。
- `src/motion.js`：GSAP ScrollSmoother 的桌面平滑滚动、首屏截图轻微视差、区块进场与锚点定位，保留浏览器原生滚轮事件。
- `src/screens.js`：截图清单与语言目录，生成脚本与页面共用。
- `public/assets/`：截图、App 图标、矢量图标 sprite 和字体，可直接构建，无需重新生成。

### 截图、图标与形状

截图、App 图标和矢量图标来自 Android 项目现有资源。默认目录结构为同级的 `BiliTools/` 与 `BiliTools-website/`；更新 `../BiliTools/docs/assets/screenshots/{zh,en}/` 后运行 `npm run assets`，同步 8 个界面 × 中英文 × 浅深色共 32 张截图。Android 仓库位于其他位置时，可运行 `npm run assets -- <Android 项目根目录>`。

每张截图输出两档：720 宽的 WebP 供常规屏幕显示，原图 JPG 原样复制（不重新编码）供高像素密度屏幕与放大查看，保留 Android 仓库中已无损优化的画质与 Display P3 色彩配置。页面通过 `srcset` 与 `sizes` 让浏览器按显示尺寸选择；明暗版本由 `<picture>` 切换，手动切换主题时由脚本同步。

App 图标使用透明底源文件，由 CSS 绘制背景与圆角，避免已有描边被二次裁切。图标生成器保留 group 位移、透明路径和偶奇填充，确保 Material Symbols 的负坐标路径正常显示。

顶栏「界面」与首屏系统要求分别使用 Google Material Symbols Rounded 的 [view_quilt](https://github.com/google/material-design-icons/blob/master/symbols/android/view_quilt/materialsymbolsrounded/view_quilt_24px.xml) 和 [android](https://github.com/google/material-design-icons/blob/master/symbols/android/android/materialsymbolsrounded/android_24px.xml)，遵循 [Apache License 2.0](public/assets/licenses/Material-Symbols-Apache-2.0.txt)。原始矢量保存在 `scripts/icons/`，运行 `npm run assets` 时与 App 图标一起转成 SVG。

功能卡片的图标容器与首屏的背景形状来自 `scripts/material-shapes.mjs`，以极坐标近似 Material 3 Expressive 形状库中的饼干、四叶草与花朵，参数与 Android 仓库 README 横幅（`docs/横幅/banner.html`）一致，随图标一起写入 `icons.svg`。近似公式位于 `src/material-shapes.js`，选色器的色块也用它在运行时生成点数相同的圆形与饼干形 `clip-path: polygon()`，两者之间才能逐点过渡。下载区的 `public/assets/cookie-nine.svg` 则直接导出自 App 当前依赖的 `MaterialShapes.Cookie9Sided`（Material 3 `1.5.0-alpha27`、Graphics Shapes `1.0.1`），保留原始三次贝塞尔控制点与 `toShape()` 的居中方式。升级形状库时应重新导出 `getCubics()`，不要手工描摹、简化曲线或分别拉伸横纵坐标。小电视沿用 App 的 46:64 画布比例，素材不透明本体的中心与底座旋转中心重合，底部阴影不参与居中计算。

### 字体

Google Sans Flex 来自 `../BiliTools/app/src/main/res/font/google_sans_flex.ttf`。网站固化 `ROND=100` 及其余未使用的轴，保留 400–700 可变字重并裁剪为拉丁字符。中文只使用系统自带、字重齐全的字体，依次为 Noto Sans SC（Windows 10/11 自 2025 年起随系统更新提供）、苹方（macOS / iOS）、Noto Sans CJK SC 与思源黑体（Linux）、微软雅黑（较旧的 Windows），Android 交给系统字体。不列 HarmonyOS Sans、MiSans 等需手动安装的字体：它们在电脑上常缺粗体或被拆成多个字体家族，而页面禁用了伪粗体，标题会显得很细。字体更新时运行：

```sh
python -m pip install fonttools brotli
python scripts/generate-font.py
```

Android 仓库位于其他位置时，将项目根目录作为最后一个参数传入，例如 `python scripts/generate-font.py D:\Projects\BiliTools`。

英文区域缺少的弯引号、撇号等标点由系统界面字体补齐，避免中文字体的全角字宽。字体遵循 SIL Open Font License 1.1，完整文本见 `public/assets/licenses/Google-Sans-Flex-OFL.txt`，字体文件内的原始版权与许可证元数据亦予保留。

## 页面结构与交互

- **顶栏**：参照 MD3 Expressive 悬浮工具栏的胶囊，不用描边，配一层柔和阴影与页面分开。容器带一丝主色：浅色近白，88% 不透明加强模糊，只让下方内容的颜色映上来；深色比页面高一档并保持不透明——浏览器按 8 位色深合成，模糊后的渐变只跨几个色阶，暗部会出现明显的色彩断层。系统要求减少透明效果时浅色也改用不透明底。左侧品牌，中间为带图标的页内导航（功能／界面／下载／问答），右侧为语言切换、明暗切换与 GitHub；内部按钮不再各自垫底色，只有当前阅读的区块带选中指示。窄于 1080px 时导航只保留文字，窄于 720px 时收起导航，窄于 400px 时语言按钮只保留图标。所有图标入口保留至少 44px 的点击区域。
- **首屏**在桌面端左右排布。左侧依次为产品名、标语、用途、下载与源码按钮，以及带 Android 图标的系统要求。右侧展示三张应用截图。窄于 960px 时上下排列，窄于 640px 时只保留顶栏里的产品名与源码入口，首屏居中展示两行标语、简短用途、下载按钮和系统要求。
- **功能卡片**先列出支持的内容类型。分享与画质两张卡片各用一种底色，导出、批量下载、语言和本机存储使用同一中性底色，通过图标和标题区分。手机上按这两组纵向排列。
- **界面展示与放大查看**在桌面端左侧显示截图，右侧显示序号、说明和两列界面标签。左右箭头与侧图至少相隔 16px。窄于 960px 时标签改为下方单行横滑，窄于 640px 时收起箭头。弹窗采用原生 `<dialog>` 管理焦点，尺寸由视口决定；图片解码后滑移淡入，快速切换只呈现最新请求，支持方向键与 Escape。
- **问答**：原生 `<details>` 组成的分段列表，首尾外角更圆，展开项四角变圆并与相邻项拉开距离，高度按弹簧曲线展开（见 `src/faq.js`）。整项是一个可点击的表面：悬停色与水波纹铺满整项，只用整项的圆角裁切，展开后标题行周围不会再出现一圈内层圆角；水波纹仍插在 `<summary>` 内（收起的 `<details>` 不渲染其余内容），由整项负责定位与裁切。
- **滚动**：桌面鼠标滚轮使用 0.6 秒平滑参数，触屏保留原生滚动。区块进场只改变透明度与位移，元素始终可聚焦；鼠标或触摸点击不会触发页面滚动，键盘聚焦时才把目标带入视野。
- 开启 `prefers-reduced-motion: reduce` 时禁用装饰动画、进场动画和滚动平滑过渡。
- 明暗主题使用与 App 协调的语义色；功能说明以 Android 仓库 README 为依据，音画质说明保留内容源与账号权限限制。
- `npm run check` 校验两个页面的语言属性、未渲染的占位符、HTML 锚点与无障碍引用、资源引用（含 `srcset` 每个候选）、脚本语法及构建后的相对资源路径；构建后的样式还会检查压缩是否丢掉了标准 `backdrop-filter`、每个动画是否都有对应的 `@keyframes`（这两类问题在开发服务中看不出来）。另外会实际渲染每个 SVG 图标以检查空白回归。浏览器布局与交互仍应在发布前按需要验收。

## 发行版与下载

- 访问页面时从 `https://api.github.com/repos/happycola233/BiliTools/releases/latest` 获取最新正式版，超时为 15 秒。版本只来自 GitHub，无需维护额外的版本文件。切换架构沿用当次结果，超过 5 分钟再点击下载会先复查版本，从浏览器前进后退缓存恢复页面时也会复查。
- 主按钮直接使用 GitHub 的 `browser_download_url`。只接受本仓库已上传的 `BiliTools-{标签}-{架构}.apk`，文件名、下载地址与发行标签必须一致。国内备用线路位于主按钮下方，跟随同一个安装包。
- 发布时将与 GitHub 完全相同的 APK 上传至 `https://files.happycola.top/bilitools/`。只有选择备用线路才对所选文件发送一次 `HEAD` 请求，超时为 8 秒。文件站需要允许官网跨域读取，并返回 200 和与 GitHub 一致的 `Content-Length`。这一步只检查可用性与大小。文件未同步或检查失败时提示使用 GitHub。
- 文件大小直接读取资产的 `size` 字节数，以 MiB（1 MiB = 1,048,576 字节）显示，每个选项均可查看；悬停大小可查看准确字节数。无需对安装包逐个发送探测请求。
- 支持 `arm64-v8a`、`armeabi-v7a`、`universal`、`x86` 和 `x86_64`。架构菜单使用原生 `popover="auto"` 和 `menuitemradio` 语义，支持上下方向键、Home / End、Enter / Space、Escape、Tab 与点击外部关闭。缺少的架构会禁用，复查时若所选架构已不可用，需重新选择后再下载。
- 分体按钮采用 M3 Expressive Medium 尺寸（高 56px）：左段为图标加单行标签「下载 BiliTools」，右段为下拉箭头，两段之间留 2px 缝隙；内侧小圆角在悬停或按下时变大，展开菜单时右段变为圆形并旋转箭头。当前安装包与大小显示在按钮下方的辅助说明中，切换架构后随之更新。菜单位于浏览器顶层，打开期间跟踪平滑滚动中的按钮位置，并根据视口空间向上或向下展开；菜单焦点不会触发页面平滑滚动。
- 检查中不提供 APK。接口失败或最新正式版缺少安装包时提供「重新检查」和「前往 GitHub」。关闭 JavaScript 时只提供 [GitHub 最新发布页](https://github.com/happycola233/BiliTools/releases/latest)。两种语言都不内置固定版本号或安装包直链。
- 项目仓库、当前更新记录、历史版本与安装说明保留独立入口。`npm test` 覆盖包名和架构匹配、异常响应、下载来源、备用文件大小、无脚本入口及多语言文案。

接口、架构与组件参考：[GitHub 最新发行版 API](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)、[Android ABI 说明](https://developer.android.com/ndk/guides/abis)、[M3 Expressive Split button](https://m3.material.io/components/split-button)、[WAI-ARIA 菜单按钮模式](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/)、[WAI-ARIA 标签页模式](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)、[Google 多语言网站指南](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)。Material 当前尚未提供 Expressive split button 的官方 Web 实现，本站沿用原生 HTML / CSS / JavaScript 实现交互与设计规范。

设计和实现参考：[Material 3 Expressive](https://m3.material.io/blog/building-with-m3-expressive)、[ScrollSmoother](https://gsap.com/docs/v3/Plugins/ScrollSmoother/)、[ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/)、[Google Sans 字体许可](https://github.com/googlefonts/googlesans/blob/main/OFL.txt)。项目色彩依据 `../BiliTools/docs/配色系统/`，未修改 Android 的生成配色文件。

## 开源协议

网站源码及其中来自 App 的图标、截图与配色遵循 [GPL-3.0-or-later](LICENSE)，与 [BiliTools Android](https://github.com/happycola233/BiliTools) 一致。第三方内容保留各自的许可：Google Sans Flex 字体见上文「字体」；GSAP 使用其[标准许可](https://gsap.com/standard-license/)，构建保留库内 `/*! @license */` 形式的版权声明；canvas-confetti 遵循 ISC 许可。
