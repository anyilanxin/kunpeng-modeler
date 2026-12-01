# 需求文档：UI 框架替换——Vue 3 + Naive UI → React 19 + Ant Design 6

- 日期：2026-12-01
- 分支：`feat/main-zxh-react-antd-ui`（按 branch-create 规范，基于 origin/main）
- 参考工程：kunpeng-engine `kunpeng/gateway/gateway-webapp/web`（React 18 + AntD 5 + Vite hash 路由 + react-i18next + 明暗双算法主题）
- 状态：待评审

## 1. 是什么 / 为什么

把本仓前端 UI 从 **Vue 3 + Naive UI + Pinia + vue-router + vue-i18n + UnoCSS** 整体替换为 **React 19 + Ant Design 6**（antd 6.7.2 作为通用 UI 组件库；评审时初定 React 18 + AntD 5，用户同日改定最新版），**不再使用 Vue**。工程模式（i18n 检测/持久化、buildTheme 明暗 token、hash 路由、FOUC 防闪内联脚本）参考 kunpeng-engine gateway-webapp 的成熟做法。

**不变的部分**：

- **Tauri 桌面壳零改动**：`src-tauri/`（Rust、tauri.conf.json、打包配置）不动，前端仍是 vite 产物挂 `dist/`，`frontendDist` 与 devUrl 不变；
- **建模器内核零改动**：`@kunpeng-io/bpmn-js` / `dmn-js` / `properties-panel` / `toolbar` / `linting` / `behaviors` 均为框架无关 JS，DOM 挂载式集成，只在 React 组件里换生命周期写法（onMounted/onBeforeUnmount/watch → useEffect/useRef）；内核 i18n 仍走 `@kunpeng-io/bpm-i18n` config 词典通道；
- **框架无关代码直接复用**：`services/modelFile.ts`（Tauri fs/dialog）、`utils/{bpmn-templates,dmn-templates,hash,id}.ts`、内核集成逻辑本体、三语词典内容（格式从 TS 转为 react-i18next JSON）；
- **Apache-2.0 协议头契约**（2026-11-27）：所有新建 `.ts/.tsx/.css` 文件带同款 Apache 头；`index.html` 在 `<!doctype html>` 后带 `<!-- -->` 头。

## 2. 迁移面盘点（现状）

| 维度 | 现状 | 处置 |
|------|------|------|
| Vue 组件 ×14（4472 行） | App/BpmnModeler/DmnModeler/CodeEditor/CssVarsBridge/FlowAnimation/LogoHolo + modeler/{TitleBar,StatusBar,ProblemsPanel,VersionPopover} + ModelerLayout + HomeView/DesignerView | 逐个重写为 `.tsx`（逻辑等价移植，模板→JSX，样式→纯 CSS） |
| Pinia stores ×4（tabs/theme/panelLayout/lintIssues） | 全局状态 | 迁 **zustand**（语义最接近 Pinia，样板最少）；面板宽高仍走 localStorage 持久化 |
| vue-router（2 路由：`/`、`/designer/:type`） | history 模式 | **react-router-dom HashRouter**（Tauri 桌面端安全 + 参考工程同款 hash 路由） |
| vue-i18n + TS 词典 ×3（zh-CN/zh-TW/en） | 宿主词条 | **react-i18next + 既有 TS 词典**（`git mv` 迁入 `src/i18n/locales/`，词条内容原样、不转 JSON；检测/持久化/浏览器 tag 映射逻辑照搬 gateway-webapp） |
| naive-ui（模板自动导入 + useThemeVars/darkTheme/四语言包/DropdownOption） | UI 组件库 | 换 **antd** 对应组件（Dropdown/Popover/Table/Badge/ConfigProvider 等）；语言包换 antd `zhCN/zhTW/enUS` |
| UnoCSS + uno.config | 原子类 | **移除**（参考工程走纯 CSS + CSS 变量）；现有样式语义随组件重写迁到 CSS 文件 |
| @vueuse/core | 依赖存在但 src 零引用 | 随 Vue 系一并移除 |
| vite.config.ts | vue() + UnoCSS + AutoImport/Components(NaiveUiResolver) | 换 `@vitejs/plugin-react`；**保留** `__APP_VERSION__` define、`@` alias、Tauri 端口 1420/strictPort/HMR/watch 配置原样 |
| tsconfig / eslint | @vue/tsconfig、eslint-plugin-vue | 换 React 版 tsconfig（jsx: react-jsx）+ eslint-plugin-react-hooks；prettier/airbnb base 保留 |
| auto-imports.d.ts / components.d.ts / *.vue | — | 删除 |

## 3. 关键技术决策（待评审确认）

| # | 决策点 | 方案（推荐） | 备选 |
|---|--------|--------------|------|
| 1 | React 版本 | **18.x**（参考工程同款，模式 1:1 可抄） | 19 |
| 2 | AntD 版本 | **6.7.2**（2026-12-01 用户定版：直接用最新版；`@ant-design/icons@6` 必须配套升级——icons v6 与 antd 5 不兼容；React ≥18；CSS 变量默认开启（Tauri WebView 满足）；Button `type` 拆为 `color`/`variant` 但保留别名；弹层 DOM 优化不依赖内部 .ant-* 结构）。参考工程（gateway-webapp，antd ^5.22.2）的模式可照搬，theme token/darkAlgorithm API 未变；engine 仓升级由其自行处理（2026-12-01 用户裁定，见 §4 阶段 5 取消说明） | — |
| 3 | 状态管理 | **zustand**（四个 store 迁移直观） | 纯 Context + hooks（参考工程做法，但 tabs store 跨组件面大，样板多） |
| 4 | 样式方案 | **纯 CSS + CSS 变量**（global.css + 按域拆分文件），`html[data-theme='dark']` 变量翻转；内核画布暗色仍走现有 `--bio-*` 令牌与 modeler-dark.css 覆盖 | 保留 UnoCSS（React 下可用但参考工程不用，两套并存冗余） |
| 5 | 暗色主题 | AntD `darkAlgorithm` + `buildTheme(mode)`（照搬参考，品牌色/表面色按本仓现值重调）；FOUC 内联脚本进 index.html；持久化 key 延续现有 `kunpeng-theme-mode` | — |
| 6 | i18n | react-i18next，持久化 key 延续现有（语言检测/`html.lang`/`document.title` 随语言更新照搬参考）；**代码禁写死 UI 文案** | — |
| 7 | 入口挂载点 | index.html 挂载点 id 由 `#app` 改 `#root`（React 惯例，Tauri 无感知） | 保留 #app |

## 4. 分阶段计划

| 阶段 | 范围 | 验证 |
|------|------|------|
| **1 基座切换** | 依赖增删（去 vue 系 7 项 + naive-ui/uno/vueuse；加 react 系 8 项）、vite.config/tsconfig/eslint/index.html 改造、main.tsx 入口、HashRouter 两路由、react-i18next + JSON 词典迁移、ThemeModeContext + buildTheme + ConfigProvider、ModelerLayout 外壳 + HomeView/DesignerView 骨架（建模器区先占位） | `pnpm build` 绿；`pnpm dev` 首页/设计器路由可达；亮暗切换 + 三语言切换生效 |
| **2 建模器核心** | tabs/theme/panelLayout/lintIssues → zustand；BpmnModeler/DmnModeler/CodeEditor TSX 重写（内核 attach/detach、toolbar、properties panel、lint 接线）；modelFile 服务接线；DesignerView 组装完成 | 桌面端 `pnpm tauri dev`：BPMN/DMN 双线新建/打开/编辑/保存；palette、属性面板、lint 面板工作 |
| **3 周边与清理** | TitleBar/StatusBar/ProblemsPanel/VersionPopover/FlowAnimation/LogoHolo；CssVarsBridge 等价物（AntD token → `--bio-*` 变量桥）；删除全部 .vue/uno.config/自动生成 d.ts/vue 残留依赖 | 全量冒烟：导入导出、拖拽建形、亮暗双主题逐页看、三语言、版本弹层、窗口状态 |
| **4 收尾同步** | dev-workflow 6/8 步：执行记录回填本文档；AGENTS.md 更新（技术栈行、开发循环、陷阱复核）、ZCode 记忆同步 | 提交门禁 `pnpm build`；分主题提交 |
| ~~**5 跨仓：engine webapp antd 升级**~~（2026-12-01 用户追加，同日取消） | **已取消**：kunpeng-engine 侧自行处理 gateway-webapp 的 antd 升级，本仓不涉及 | — |

每阶段独立提交；`src-tauri/` 不动，故打包验证按门禁 `pnpm build` + 桌面端 `pnpm tauri dev` 实测，收尾可视情况补 `build:dmg` 出包验证。

## 5. 风险与对策

1. **内核集成回归面大**（画布/面板/lint/主题联动）——阶段 2 单独成段，逐项对照 Vue 版行为移植，出问题可对照旧实现（旧代码在同一提交历史里可回看）；
2. **暗色令牌桥**：现有 `--bio-*` 变量由 naive-ui useThemeVars 派生，AntD 下改从 `theme.getDesignToken()`（ConfigProvider token）派生，键名映射表需逐个对齐；
3. **词典键结构差异**：vue-i18n 嵌套对象 → react-i18next 默认 `.` 分隔嵌套，JSON 结构可直接沿用；内核 toolbar/panel 的 i18n 通道（config 词典）与 UI 框架无关，不动；
4. **UnoCSS 类名迁移遗漏**：样式随组件逐个重写，不搞全局机械替换；每组件迁完即目检；
5. **构建产物体积**：React+antd 与 Vue+naive-ui 同量级，DesignerView 已是单大 chunk（5.2MB 警告存量），无回退风险。

## 6. 验收标准

1. `package.json` 无任何 vue 系依赖（vue/pinia/vue-router/vue-i18n/naive-ui/uno 系/vueuse/@vitejs/plugin-vue/eslint-plugin-vue/@vue/tsconfig），src 下无 `.vue` 文件；
2. `pnpm build` 绿；`pnpm tauri dev` 桌面端全功能冒烟通过（双线建模、导入导出、lint、亮暗、三语言、版本弹层、文件对话框）；
3. 全部新建文件带 Apache-2.0 协议头（本仓契约）；
4. 参考工程的可复用模式（i18n/theme/切换器）与本仓品牌现值对齐，UI 风格连续不突变；
5. AGENTS.md / 记忆同步完成，`dist/index.html` 构建噪声不卷入提交。

## 7. 执行记录

分支 `feat/main-zxh-react-antd-ui`，2026-12-01 一日内完成阶段 1-4（阶段 5 取消）。

### 阶段 1 基座切换

- 依赖：新增 react 19.3 / react-dom / antd 6.7.2 / @ant-design/icons 6 / zustand 5 / react-router-dom 7 / i18next 27 / react-i18next 18 / @vitejs/plugin-react 6 / eslint-plugin-react-hooks 7；Vue 系依赖在阶段 3 统一剪除。
- 工程：`vite.config.ts` 仅保留 `react()` 插件 + `__APP_VERSION__` define + `@` alias；`tsconfig.json` `jsx: react-jsx`、include 去 `.vue`；`.eslintrc.js` 去 vue parser；`index.html` 挂载点 `#root`、入口 `main.tsx`、FOUC 防闪内联脚本（读 `kunpeng-theme-mode` / `kunpeng-lang`）。
- 基础设施：`stores/{theme,tabs,panelLayout,lintIssues}.ts` zustand 重写（持久化 key 不变）；`i18n/` react-i18next + 三语词典 `git mv` 迁入（词条原样）；`theme/index.ts` `buildTheme(isDark)`（品牌蓝 #165DFF，暗色 `darkAlgorithm`）；`CssVarsBridge.tsx` 把 AntD token 同步为 `--app-*`（替代 `--naive-*`）。
- chrome 组件 TSX：TitleBar（AntD Dropdown：新建 / 更多 click 触发，语言 / 主题 hover 触发）、StatusBar、ProblemsPanel、VersionPopover、FlowAnimation、LogoHolo；ModelerLayout（Outlet 外壳 + OS 文件打开恢复）、HomeView、DesignerView 骨架；`styles/ui.css` 全量 chrome 样式（`--naive-*` → `--app-*`）。
- 实测修正：`lintIssues.ts` selector 的 `?? []` 兜底改为模块级 `EMPTY_ISSUES`（字面量每次新引用 → `getSnapshot should be cached` → 整树崩）。

### 阶段 2 建模器核心

- `CodeEditor.tsx`（CodeMirror 6 受控封装，dark/readonly 变化销毁重建，外部 value 全量替换）；`BpmnModeler.tsx` / `DmnModeler.tsx`（内核 attach/detach、`[theme, lang]` 依赖重建 + 代际守卫防止在途 init 操作已销毁实例、saveAndEmit 防抖、lint 接线、XML 视图往返、属性面板拖拽、`useImperativeHandle` 暴露 `importXML/saveXML/getModeler/refreshCanvas`）；`DesignerView.tsx` 组装（ref 回调按 tab 缓存保证引用稳定、lint 结果映射写入 store、tab 切换 refreshCanvas）；`styles/modeler.css` 承接三个 .vue 的 scoped 样式。
- 实测修正：`key` 不经 spread 传入（React 19 警告）；`theme` 显式标注 `'dark' | 'light'`（对象字面量里被拓宽为 string）；ModelerLayout 去掉未使用 import。

### 阶段 3 清理

- `git rm` 全部 17 个 `.vue` + `main.ts` + `router/` + `locales/index.ts` + `uno.config.ts` + `auto-imports.d.ts` + `components.d.ts`；`package.json` 剪除 vue / pinia / vue-router / vue-i18n / naive-ui / @vueuse/core / unocss / @iconify/json / unplugin-auto-import / unplugin-vue-components / @vitejs/plugin-vue / @vue/devtools / @vue/tsconfig / eslint-plugin-vue / vite-plugin-vue-devtools / vue-tsc 并重排为字典序；`vite-env.d.ts` 去 `declare module '*.vue'`。
- 实测补漏：去 UnoCSS 后其 preflight reset 一并消失，`body` 恢复 8px 默认外边距 → 100vh 根容器多出 16px 滚动条（标题栏坐标整体偏移 16px）。在 `ui.css` 顶部补回等价最小集（全局 box-sizing / `body{margin:0}` / `html,body,#root{height:100%}` / `body{overflow:hidden}`）。

### 验证结果（浏览器模式 `pnpm dev`，IAB 实测）

| 项 | 结果 |
|----|------|
| `pnpm build` | 绿（4-7s；内核进 bundle 后单 chunk ~6MB，与 Vue 版同量级） |
| `npx tsc --noEmit` | 0 错误 |
| 首页 / 三语言切换 / 三态主题 | 阶段 1 已验（en / zh-TW / zh-CN 持久化 + html.lang + 文案） |
| BPMN 新建 | 画布、palette、内核工具栏、属性面板（中文词典命中）、StatusBar、tab 未存标记齐全 |
| 主题切换 | 暗→亮→暗各重建一次：`djs-container` 始终为 1（无重复挂载），画布底色 / 起点填充色随主题变化 |
| 语言切换 | 双内核按新语言重建（工具栏 / StatusBar 全英文），tabs 与 modeler 句柄无丢失 |
| XML 视图往返 | 编辑器加 `name="React!"` → 切回模型 → 业务对象读到该值、tab.xml 同步；非法 XML 容错与 Vue 版一致（捕获报错、画布保留、tab.xml 不污染） |
| DMN 新建 + 双 tab 切换 | 非激活容器 `display:none` 尺寸 0，切回后画布恢复 1251×652，lint 激活 tab 同步 |
| 属性面板拖拽 | 拖宽 340→460；上限钳制 70% 视口；过阈值"不再缩窄"+ 松手折叠（handlebar 出现、画布撑满）；折叠态按下即展开并同手势以默认宽 340 起算拖拽 |
| 清理后冒烟 | 加载的 93 个模块资源中 0 个 vue / naive-ui / pinia / unocss |

### 偏差与决策

- **antd 版本**：评审时推荐 5.x，用户定版 6.7.2（`@ant-design/icons` 同步 v6），已按 6.x 迁移要点核对（Button `type` 别名兼容、Dropdown `menu.items` 写法、弹层 props）。
- **zeroRuntime 评估（2026-12-02 用户问询后调研，结论：不采用）**：antd 6 的 CSS 变量模式为无条件内核行为（`useToken` 恒定构造 cssVar，无开关），实测亮暗切换组件结构样式零重建（36 个 style 标签数不变、仅变量值块原地更新），动态主题性能红利已生效；zeroRuntime 收益是省首渲染样式注入（本仓 Tauri 桌面壳无网络成本，收益≈0），代价为全量 antd.css（1MB）+ 与 darkAlgorithm 运行时切换的组合属未文档化行为 + 开关挂载后不可变更。维持 `buildTheme` + `darkAlgorithm` 现状。
- **阶段 5 取消**：kunpeng-engine 侧自行处理 gateway-webapp 的 antd 升级，本仓不涉及。
- **未动范围**：`src-tauri/`、`services/modelFile.ts`、`utils/*`、内核样式 `modeler-base.css` / `modeler-dark.css`。

### 遗留（本次不处理，另行立项）

1. 桌面端 `pnpm tauri dev` 全功能冒烟（文件对话框 / Tauri fs 读写 / 双击打开）本次仅在浏览器模式验证，需人工跑一遍；`src-tauri/` 未动故打包门禁按需补 `build:dmg`。
2. ESLint 不可运行：`.eslintrc.js` 为 CJS 而 package.json `"type":"module"`（存量问题），需迁移到 `eslint.config.js` flat config。
3. README 主体仍为早期模板文案（TvTa UI、系统功能等描述与本仓不符），仅本次修正了技术栈与目录树。
4. `vite-plugin-compression / dts / eslint / node-polyfills / svg-icons / top-level-await`、`vite-svg-loader`、`less`、`lodash(-es)` 等 devDeps 在 `vite.config.ts` 中已无引用，属存量未清理依赖。
