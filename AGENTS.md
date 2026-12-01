# AGENTS.md — AI 协作开发入口

> `CLAUDE.md` 是指向本文件的**软链接**（非实体文件）：Claude Code 与 ZCode 共用同一份入口，内容只改本文件，勿把软链替换成实体文件。

## 这个仓库是什么

Kunpeng Modeler：鲲鹏 BPMN 2.0 / DMN 1.6 桌面建模应用（**Tauri 2.0 + React 19 + Vite** 单应用；UI 为 Ant Design 6（`@ant-design/icons` v6 配套），状态 zustand，路由 react-router-dom（HashRouter），国际化 react-i18next——2026-12-01 由 Vue 3 + Naive UI + Pinia + UnoCSS 整体迁移而来，工程模式参考 kunpeng-engine `gateway-webapp`；macOS dmg / Windows NSIS 双平台分发，productName `Kunpeng Modeler`）。

- **本仓只做宿主层**：建模器内核全部来自 npm 已发布包 `@kunpeng-io/*`（bpmn-js / dmn-js / properties-panel / linting / behaviors / toolbar / bpm-i18n 等，2026.11.x），内核开发在兄弟仓库 `kunpeng-bpm`（turbo + pnpm monorepo）——画布行为、渲染、建模 API、规范语义类问题去内核仓修复、发版，再回本仓升级依赖，不在本仓改内核。
- 关键代码：`src/components/BpmnModeler.tsx` / `DmnModeler.tsx`（两线建模器宿主组件：内核 attach/detach、属性面板拖拽、XML 视图切换）/ `CodeEditor.tsx`（CodeMirror 6）、`src/components/modeler/`（问题面板 / 状态栏 / 标题栏 / 版本弹层）、`src/views/`（HomeView / DesignerView）、`src/layouts/ModelerLayout.tsx`（外壳 + OS 文件打开恢复）、`src/stores/`（zustand：tabs / theme / panelLayout / lintIssues）、`src/i18n/`（react-i18next + 三语词典）、`src/theme/`（AntD 明暗 token）、`src/styles/`（ui.css chrome / modeler.css 宿主容器 / modeler-dark.css 内核暗色覆盖）、`src/services/modelFile.ts`（文件打开保存，走 Tauri fs/dialog）、`src-tauri/`（Rust 薄壳，仅 main.rs / lib.rs，加打包配置）。
- 版本唯一来源：根 `package.json` 的 `version`（编译期注入 `__APP_VERSION__`，`tauri.conf.json` 引用 `../package.json`）。
- **开源协议（2026-11-27 起）**：本仓整体 **Apache-2.0**——根 `LICENSE` 全文 + `NOTICE` 署名 + 源码协议头（格式对齐 kunpeng-engine，版权行 `Copyright © 2026 anyilanxin zxh (anyilanxin@aliyun.com)`）。**新建源码文件（ts/tsx/css/rs/sh/nsi/html/xml/plist）必须带同款协议头**；不加头的范围：自动生成文件（图标等）、JSON、锁文件、docs/。头样例与完整排除清单见 [docs/2026-11-27-apache-license.md](docs/2026-11-27-apache-license.md)。
- 仓库：github.com/anyilanxin/kunpeng-modeler；三平台打包指南见 [docs/build-guide.md](docs/build-guide.md)（其 `cd dists/kunpeng-modeler` 是 monorepo 时代旧路径，本仓直接在根目录执行）。

## 恢复开发现场（每次新会话的固定动作）

1. 需求/开发计划文档在 `docs/`（dev-workflow 闭环产物，2026-10-24 起），先看有无进行中条目；**进度辅以 git 历史**：`git log --oneline -15` 看最近在做什么、遗留什么；
2. 按下方「技能路由」按需加载技能（ZCode 按 SKILL.md 的 description 自动触发；其他工具手动通读）；
3. 有长期价值的结论写入 ZCode 长期记忆（跨会话自动可用）。

## 技能路由（什么时候用哪个技能）

| 任务 | 技能入口 |
|------|----------|
| **任何开发/需求更改**（功能/缺陷/重构/行为变更，开工第一步） | [dev-workflow](.agents/skills/dev-workflow/SKILL.md)（八步闭环 + 评审门，硬性流程总闸，先于一切开发类技能；含宿主层/内核归属判定） |
| 改动收尾提交 / 编写 commit message / 决定是否 push | [commit-standards](.agents/skills/commit-standards/SKILL.md)（本地技能：门禁 `pnpm build`，涉桌面端另跑 tauri 打包） |
| 建模器内核开发 / 调试 / bug 修复 | [bpmn-js](../kunpeng-bpm/.agents/skills/bpmn-js/SKILL.md) / [dmn-js](../kunpeng-bpm/.agents/skills/dmn-js/SKILL.md)（内核仓技能，切到 `../kunpeng-bpm` 工作） |
| `@kunpeng-io/*` 版本升级、跨仓契约同步、npm 发版协调 | [iteration](../kunpeng-bpm/.agents/skills/iteration/SKILL.md)（内核仓技能） |
| BPMN / DMN 规范语义与结构争议仲裁 | [bpm](../kunpeng-bpm/.agents/skills/bpm/SKILL.md) / [dmn](../kunpeng-bpm/.agents/skills/dmn/SKILL.md)（内核仓技能） |
| 功能规划、需求澄清、里程碑与验收裁决 | [prd](../kunpeng-bpm/.agents/skills/prd/SKILL.md)（内核仓技能） |
| 桌面端打包（dmg / exe 交叉编译） | [docs/build-guide.md](docs/build-guide.md) |

> 跨仓技能路径按「兄弟目录检出」书写（`../kunpeng-bpm`）；克隆布局不同时按仓库名定位。本仓任务大多落在应用层 + commit-standards；一旦要动内核源码，就整体切换到内核仓的工作方式（以其 AGENTS.md 为准）。

## 开发与验证流程

**一切开发与需求更改走 [dev-workflow](.agents/skills/dev-workflow/SKILL.md) 八步闭环（硬性，2026-10-24 定）**：分支 → 需求文档（`docs/`）→ 开发计划 + **用户评审门** → 编码 → 验证 → 总结 → 迭代 → 同步技能。跳步直改代码、无评审先开工均为违规；唯一豁免：用户明示"此件一步完成、无需评审"。以下 1-5 条为该闭环在编码/验证/收尾阶段的本仓细则。

1. 动手前先判问题归属：宿主层（布局 / 面板 / 文件 IO / 主题 / 标签页 / 打包）在本仓修；内核行为问题去内核仓修（见技能路由）；
2. 只用文件编辑工具改源码（Mimosa 拦截 sed 等命令直写）；
3. 标准开发循环 `pnpm tauri dev`（内部起 vite @ localhost:1420）；纯前端可 `pnpm dev`，但 Tauri API（fs / dialog 等）仅桌面端可用；
4. **实测通过再收尾**，不接受"应该没问题"：UI 改动亮 / 暗双主题都要看（chrome 颜色引用 `--app-*`——AntD 令牌经 `CssVarsBridge` 派生；内核画布暗色走 `html.dark` 下的 `--bio-*` 语义令牌覆盖）；`@kunpeng-io/*` 依赖升级要冒烟导入导出、主题切换、lint 面板；
5. 按 [commit-standards](.agents/skills/commit-standards/SKILL.md) 收尾提交：门禁 `pnpm build` 通过；涉 `src-tauri/` 另跑对应 `build:dmg` / `build:exe` 验证；按路径暂存，多主题拆分提交。

## 致命陷阱速记

1. **zustand selector 返回值必须引用稳定**：`?? []` / `?? {}` 字面量兜底会触发 React `getSnapshot should be cached` → 无限重渲染、整树崩掉（2026-12-01 实测新建 tab 瞬间白屏）；兜底用模块级常量（见 `lintIssues.ts` 的 `EMPTY_ISSUES`）；
2. **内核 i18n 词典为构造期装配**：语言 / 主题变化 = 销毁重建 Modeler（`BpmnModeler.tsx` / `DmnModeler.tsx` 的 init effect 依赖只放 `[theme, lang]`，切勿把 `props.xml` 放进依赖——它由 Modeler 自身的 change 事件回写，会形成重建死循环）；`refreshCanvas()` 内置一拍延迟是 `ProblemsPanel.notifyCanvasResize` 的契约，别改成同步；
3. **全局 reset 在 `ui.css` 顶部**（原由 UnoCSS preflight 提供，迁移后手工补回）：全局 box-sizing / `body{margin:0}` / `html,body,#root{height:100%}`——删掉会让 100vh 根容器多出 16px 滚动条，标题栏坐标整体偏移；
4. **React 19 细节**：`key` 不能经 `{...spread}` 传入（控制台警告）；传给 modeler 组件的 ref 回调须按 tab 缓存保证引用稳定，否则每次渲染 null↔实例来回写 store；不包 StrictMode（dev 双挂载会让内核 attach/detach 两次）；
5. ESLint 当前不可运行（`.eslintrc.js` 为 CJS 而 package.json `"type":"module"`，存量问题）：类型门禁用 `npx tsc --noEmit -p tsconfig.json`，构建门禁 `pnpm build`；
6. 主题切换曾销毁画布容器（2026.10.5 根因修复）：内核包降级或升级后必须回归亮暗切换；
7. 版本号只改根 `package.json`（`__APP_VERSION__` 编译期注入、tauri.conf.json 引用它），别处手改不生效或被覆盖；
8. `dist/` 整目录在 .gitignore，但历史遗留 `dist/index.html` 处于 git 跟踪状态，status 常年出现它的改动——属构建产物噪声，提交时不要卷入，也不要擅自删跟踪（除非用户明确要求处理）；
9. macOS 上打 Windows 包走 `build:exe-xwin`（cargo-xwin 交叉编译）；`build:exe` 留给 Windows 本机真 MSVC 环境。

## 常用命令

```bash
pnpm install           # 首次 / 依赖变更
pnpm tauri dev         # 标准开发循环（vite @ localhost:1420 + 桌面窗口）
pnpm dev               # 仅前端（浏览器 @ 1420，无 Tauri API）
pnpm build             # 前端构建验证（提交门禁）
npx tsc --noEmit       # 类型检查（ESLint 不可用期间的门禁）
pnpm build:dmg         # macOS dmg（当前架构）
pnpm build:dmg-arm     # Apple 芯片 dmg
pnpm build:dmg-intel   # Intel dmg
pnpm build:exe-xwin    # Windows NSIS 交叉编译（macOS 上打 exe，详见 docs/build-guide.md）
```

> 安装包产物在 `src-tauri/target/{target}/release/bundle/`（dmg / nsis 子目录）。
