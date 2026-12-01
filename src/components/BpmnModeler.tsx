/*
 * Copyright © 2026 anyilanxin zxh (anyilanxin@aliyun.com)
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, Ref } from 'react';

// 鲲鹏私有模块（@kunpeng-io 新内核：kunpeng 扩展已内置，无需注册 moddleExtensions）
import KunpengBehaviorModule from '@kunpeng-io/bpmn-js-behaviors';
import {
  BpmnPropertiesPanelModule,
  BpmnPropertiesProviderModule,
  KunpengPropertiesProviderModule,
} from '@kunpeng-io/bpmn-js-properties-panel';
import '@kunpeng-io/properties-panel/assets/properties-panel.css';
// BPMN 校验（@kunpeng-io/linting：kunpeng-compat 规则构建期内联 + 画布标注）
import lintingModule from '@kunpeng-io/linting/modeler';
import { Linter } from '@kunpeng-io/linting';
// 第三方扩展模块
import BpmnColorPickerModule from 'bpmn-js-color-picker/colors';
// bpmn-js 核心（根命名导出 Modeler；全量追加/创建弹框内核自带，无需 create-append-anything）
import { Modeler as BpmnJs } from '@kunpeng-io/bpmn-js';
// 内核悬浮工具栏插件（撤销/重做/重置/缩放/横纵切换/颜色/校验开关；宿主动作经 bpmnToolbar.actions）
import { BpmnToolbarModule } from '@kunpeng-io/bpmn-js-toolbar';
// 内核双语词典（config 通道——构造期语言装配，见包头条注释；DI 整替被默认模块 __init__ 早捕获否决）
import { bpmnI18nConfig } from '@kunpeng-io/bpm-i18n';
import gridModule from 'diagram-js-grid';
import MinimapModule from 'diagram-js-minimap';

// CSS（diagram-js 表面 + 组件皮肤，须在 diagram-js.css 之后引入；图标全部内联 SVG 无字体图标）
import 'diagram-js/assets/diagram-js.css';
import '@kunpeng-io/bpmn-js/styles';
import '@kunpeng-io/bpmn-js-toolbar/styles';
import 'bpmn-js-color-picker/colors/color-picker.css';
// @kunpeng-io/linting 画布错误标注样式
import '@kunpeng-io/linting/assets/linting.css';

import CodeEditor from '@/components/CodeEditor';
// 本地工具
import { createEmptyBpmn } from '@/utils/bpmn-templates';

/** 宿主暴露给外部的建模器能力（TitleBar 保存、ProblemsPanel 跳转/刷新画布） */
export interface BpmnModelerApi {
  importXML: (xml: string) => Promise<void>;
  saveXML: () => Promise<string | undefined>;
  getModeler: () => BpmnJs | null;
  refreshCanvas: () => void;
}

interface BpmnModelerProps {
  ref?: Ref<BpmnModelerApi>;
  xml?: string;
  lang?: string;
  theme?: 'dark' | 'light';
  showPanel?: boolean;
  panelWidth?: number;
  viewMode?: 'model' | 'xml';
  /** 非激活 tab：容器 display:none（v-show 语义，内核实例保留） */
  hidden?: boolean;
  onChange?: (xml: string) => void;
  onLint?: (reports: any[]) => void;
  onUpdatePanelWidth?: (width: number) => void;
  onUpdateShowPanel?: (val: boolean) => void;
}

const DEFAULT_PANEL_WIDTH = 340;

export default function BpmnModeler({
  ref,
  xml = '',
  lang = 'zh-CN',
  theme = 'light',
  showPanel = true,
  panelWidth = DEFAULT_PANEL_WIDTH,
  viewMode = 'model',
  hidden = false,
  onChange,
  onLint,
  onUpdatePanelWidth,
  onUpdateShowPanel,
}: BpmnModelerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const modelerRef = useRef<BpmnJs | null>(null);
  const linterRef = useRef<Linter | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 初始化代际：主题/语言重建时，让在途的旧 init 在 await 之后自动退出
  const genRef = useRef(0);
  // 拖拽手柄的 document 级监听卸载函数（组件卸载时兜底清理）
  const detachDragRef = useRef<(() => void) | null>(null);

  // 属性面板挂载 ID（唯一，避免多实例冲突）
  const [panelId] = useState(() => `bpmn-properties-${Math.random().toString(36).slice(2, 8)}`);

  // 当前 XML 内容（模型态由 saveAndEmit 持续序列化刷新；重建 Modeler 时作为内容来源）
  const currentXmlRef = useRef<string | null>(null);
  if (currentXmlRef.current === null) currentXmlRef.current = xml || createEmptyBpmn();
  // 仅驱动 CodeEditor 受控值的状态（进入 XML 视图 / 编辑器输入时更新）
  const [editorXml, setEditorXml] = useState(currentXmlRef.current);

  // 回调经 ref 转发，避免事件总线 / document 级监听捕获过期闭包
  const callbacksRef = useRef({ onChange, onLint, onUpdatePanelWidth, onUpdateShowPanel });
  callbacksRef.current = { onChange, onLint, onUpdatePanelWidth, onUpdateShowPanel };

  function saveAndEmit() {
    const modeler = modelerRef.current;
    if (!modeler) return;
    // 防抖
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      try {
        const result = await modeler.saveXML();
        const next = result.xml as string;
        currentXmlRef.current = next;
        callbacksRef.current.onChange?.(next);
        // 内容变更后重新跑校验
        void runLint(next);
      } catch (error) {
        console.error('[BpmnModeler] saveXML failed', error);
      }
    }, 300);
  }

  /**
   * 运行 BPMN 校验：调 @kunpeng-io/linting 拿到扁平 reports，
   * 推送到画布标注 + 回调给 ProblemsPanel
   */
  async function runLint(xml: string) {
    const modeler = modelerRef.current;
    const linter = linterRef.current;
    if (!modeler || !linter) return;
    try {
      const reports = await linter.lint(xml);
      // 画布错误标注
      const linting = (modeler as any).get('linting');
      linting?.setErrors?.(reports);
      // 推送到下游 ProblemsPanel
      callbacksRef.current.onLint?.(reports);
    } catch (error) {
      console.error('[BpmnModeler] lint failed', error);
    }
  }

  /**
   * 窗口大小变化时通知 bpmn-js 重新计算画布尺寸
   * 参照 AnYiBpmnDesignerKunpeng.vue 的 resizeCanvas()
   */
  function resizeCanvas() {
    if (!modelerRef.current) return;
    // 隐藏的 tab 不处理 resize（display:none 时尺寸为 0，切回时由 refreshCanvas 校正）
    const container = containerRef.current;
    if (container && container.offsetParent === null) return;
    if (resizeTimerRef.current) clearTimeout(resizeTimerRef.current);
    resizeTimerRef.current = setTimeout(() => {
      try {
        const canvas = modelerRef.current?.get('canvas') as any;
        canvas?.resized();
      } catch {
        // ignore
      }
    }, 100);
  }

  // 内核生命周期：挂载时创建；主题 / 语言变化时重建（内核 i18n 为构造期装配词典，热切换属内核缓执行项）
  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    const gen = ++genRef.current;
    const alive = () => gen === genRef.current;

    // 内核词典 config：zh-CN/zh-TW=内核 UI + 面板词典命中；en/其他=英文透传
    const kernelLocale = lang === 'en' ? 'en-US' : lang === 'zh-TW' ? 'zh-TW' : 'zh-CN';

    const additionalModules = [
      gridModule,
      BpmnColorPickerModule,
      KunpengBehaviorModule,
      BpmnPropertiesPanelModule,
      BpmnPropertiesProviderModule,
      KunpengPropertiesProviderModule,
      MinimapModule,
      lintingModule,
      BpmnToolbarModule,
    ];

    const config: any = {
      container: canvasEl,
      // 工具栏插件：重置画布用宿主模板（保 kunpeng/modeler 扩展命名空间与版本标记）
      bpmnToolbar: {
        resetXml: () => createEmptyBpmn(),
      },
      bpmnI18n: bpmnI18nConfig(kernelLocale),
      propertiesPanel: {
        parent: `#${panelId}`,
      },
      // linting 模块默认 _active=false：画布红色标注/属性面板错误提示由底部 ProblemsPanel
      // 切换到 Problems tab 时通过 linting.activate() 显式开启，避免 Output tab 污染画布。
      linting: {
        active: false,
      },
      additionalModules,
      colorPicker: {
        // 参照 packages/design 的 CUSTOM_COLOR_PICKER_COLORS 配置
        colors: [
          { label: 'Default', fill: undefined, stroke: undefined },
          { label: 'ForestGreen', fill: undefined, stroke: '#228B22' },
          { label: 'BlueNoFill', fill: undefined, stroke: '#0D4372' },
          { label: 'Blue', fill: '#BBDEFB', stroke: '#0D4372' },
          { label: 'OrangeNoFill', fill: undefined, stroke: '#6B3C00' },
          { label: 'Orange', fill: '#FFE0B2', stroke: '#6B3C00' },
          { label: 'GreenNoFill', fill: undefined, stroke: '#205022' },
          { label: 'Green', fill: '#C8E6C9', stroke: '#205022' },
          { label: 'RedNoFill', fill: undefined, stroke: '#831311' },
          { label: 'Red', fill: '#FFCDD2', stroke: '#831311' },
          { label: 'PurpleNoFill', fill: undefined, stroke: '#5B176D' },
          { label: 'Purple', fill: '#E1BEE7', stroke: '#5B176D' },
          { label: 'ExtendColorOneNoFill', fill: undefined, stroke: '#3069a7' },
          { label: 'ExtendColorOne', fill: '#8fb6f8', stroke: '#3069a7' },
          { label: 'ExtendColorTwoNoFill', fill: undefined, stroke: '#1e80ff' },
          { label: 'ExtendColorTwo', fill: '#6ab4ee', stroke: '#1e80ff' },
          { label: 'ExtendColorThreeNoFill', fill: undefined, stroke: '#75597d' },
          { label: 'ExtendColorThree', fill: '#ff6b81', stroke: '#75597d' },
          { label: 'ExtendColorFourNoFill', fill: undefined, stroke: '#ed742e' },
          { label: 'ExtendColorFour', fill: '#f3ae57', stroke: '#ed742e' },
        ],
      },
    };

    // 暗色主题渲染配置
    if (theme === 'dark') {
      config.bpmnRenderer = {
        defaultFillColor: '#1a1a1a',
        defaultStrokeColor: '#FFF',
      };
    }

    const modeler = new BpmnJs(config);
    modelerRef.current = modeler;
    // 创建 @kunpeng-io/linting 的 Linter 实例（desktop modeler + cloud 规则）
    linterRef.current = new Linter({ modeler: 'desktop', type: 'cloud' });

    // 注册事件
    const eventBus = modeler.get('eventBus') as any;
    eventBus.on('element.changed', saveAndEmit);
    eventBus.on('commandStack.changed', saveAndEmit);
    // import 路径（工具栏重置/程序导入）不在 commandStack.changed 覆盖内，
    // 挂 import.done 统一序列化同步 tab xml（初始导入触发一次，幂等无害）
    eventBus.on('import.done', saveAndEmit);

    // 加载初始内容（取最新 XML：模型态已由 saveAndEmit 同步，XML 视图态保留编辑器内容）
    const initialXml = currentXmlRef.current || createEmptyBpmn();
    currentXmlRef.current = initialXml;
    modeler.importXML(initialXml).then(() => {
      if (!alive()) return;
      // 适应屏幕
      const canvas = modeler.get('canvas') as any;
      canvas.zoom('fit-viewport', 'auto');
      // 导入后主动跑一次校验
      void runLint(initialXml);
    }).catch((error) => {
      console.error('[BpmnModeler] importXML failed', error);
    });

    window.addEventListener('resize', resizeCanvas);

    return () => {
      // 使在途的异步 init 失效
      genRef.current++;
      window.removeEventListener('resize', resizeCanvas);
      detachDragRef.current?.();
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (resizeTimerRef.current) clearTimeout(resizeTimerRef.current);
      try {
        modeler.destroy();
      } catch {
        // ignore
      }
      modelerRef.current = null;
      linterRef.current = null;
    };
    // panelId 随组件实例稳定；saveAndEmit/resizeCanvas 内部均经 ref 读取实时状态
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, lang]);

  // 视图模式切换：xml → model 时把编辑器内容导入回 modeler
  const prevViewModeRef = useRef(viewMode);
  useEffect(() => {
    const prev = prevViewModeRef.current;
    prevViewModeRef.current = viewMode;
    if (viewMode === 'xml' && prev === 'model') {
      // 切到 XML：序列化当前模型到编辑器
      void syncXmlFromModeler();
    } else if (viewMode === 'model' && prev === 'xml') {
      // 切回模型：把编辑器中的 XML 导入回 modeler（canvas 之前被隐藏，恢复后需要重新计算尺寸）
      void syncXmlToModeler().then(resizeCanvas);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  /** 切换到 XML 视图前，先从 modeler 序列化最新内容到编辑器 */
  async function syncXmlFromModeler() {
    const modeler = modelerRef.current;
    if (!modeler) return;
    try {
      const result = await modeler.saveXML();
      const next = result.xml as string;
      currentXmlRef.current = next;
      setEditorXml(next);
    } catch (error) {
      console.error('[BpmnModeler] syncXmlFromModeler failed', error);
    }
  }

  /** 从 XML 编辑器内容重新导入到 modeler（切回模型视图时调用） */
  async function syncXmlToModeler() {
    const modeler = modelerRef.current;
    if (!modeler) return;
    const next = currentXmlRef.current ?? '';
    try {
      await modeler.importXML(next);
      callbacksRef.current.onChange?.(next);
      const canvas = modeler.get('canvas') as any;
      canvas.zoom('fit-viewport', 'auto');
    } catch (error) {
      console.error('[BpmnModeler] syncXmlToModeler failed', error);
    }
  }

  // XML 编辑器内容变化（用户手动编辑 XML 时）
  function handleXmlInput(next: string) {
    currentXmlRef.current = next;
    setEditorXml(next);
  }

  async function importXML(next: string) {
    const modeler = modelerRef.current;
    if (!modeler) return;
    try {
      await modeler.importXML(next);
      const canvas = modeler.get('canvas') as any;
      canvas.zoom('fit-viewport', 'auto');
    } catch (error) {
      console.error('[BpmnModeler] importXML failed', error);
    }
  }

  async function saveXML(): Promise<string | undefined> {
    const modeler = modelerRef.current;
    if (!modeler) return undefined;
    try {
      const result = await modeler.saveXML();
      const next = result.xml as string;
      currentXmlRef.current = next;
      return next;
    } catch (error) {
      console.error('[BpmnModeler] saveXML failed', error);
      return undefined;
    }
  }

  /**
   * 刷新画布：重新计算尺寸 + 适配视口
   * 用于 tab 切换后（从 display:none 恢复显示时）重新校正画布
   */
  function refreshCanvas() {
    if (!modelerRef.current) return;
    // 延后一拍执行，确保调用方触发的 DOM 高度变化已提交
    setTimeout(() => {
      try {
        const canvas = modelerRef.current?.get('canvas') as any;
        canvas?.resized();
        canvas?.zoom('fit-viewport', 'auto');
      } catch {
        // ignore
      }
    }, 0);
  }

  // 句柄只建一次：各方法内部均经 ref 读取实时状态，避免每次渲染 null↔实例来回写 store
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useImperativeHandle(ref, () => ({ importXML, saveXML, getModeler: () => modelerRef.current, refreshCanvas }), []);

  /* ============== 属性面板拖拽调整宽度 ============== */

  function onResizeStart(e: ReactMouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    // 折叠状态下：按下即展开，并在同一手势内继续接管 mousemove，
    // 否则鼠标移动会被 diagram-js 画布（document 级监听）当作框选吞掉。
    if (!showPanel) {
      callbacksRef.current.onUpdateShowPanel?.(true);
      startResizeDrag(e, DEFAULT_PANEL_WIDTH);
      return;
    }
    startResizeDrag(e, panelWidth || DEFAULT_PANEL_WIDTH);
  }

  function startResizeDrag(e: ReactMouseEvent, startWidth: number) {
    const startX = e.clientX;
    // 拖拽过程中是否在松开时折叠面板
    let pendingCollapse = false;

    const onMove = (ev: MouseEvent) => {
      const newWidth = startWidth - (ev.clientX - startX);
      const maxW = Math.floor(window.innerWidth * 0.7);
      if (newWidth < DEFAULT_PANEL_WIDTH) {
        // 超过下限：标记折叠，不再继续缩窄
        pendingCollapse = true;
        return;
      }
      pendingCollapse = false;
      callbacksRef.current.onUpdatePanelWidth?.(Math.min(newWidth, maxW));
      resizeCanvas();
    };

    const detach = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onEnd);
      document.body.classList.remove('panel-resizing');
      detachDragRef.current = null;
    };

    const onEnd = () => {
      detach();
      if (pendingCollapse) {
        callbacksRef.current.onUpdateShowPanel?.(false);
      }
    };

    document.body.classList.add('panel-resizing');
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onEnd);
    detachDragRef.current = detach;
  }

  const isModelView = viewMode === 'model';

  return (
    <div ref={containerRef} className="bpmn-modeler-container" style={{ display: hidden ? 'none' : undefined }}>
      {/* 模型画布（v-show 语义：内核实例常驻，仅切可见性） */}
      <div ref={canvasRef} className="bpmn-canvas" style={{ display: isModelView ? '' : 'none' }} />

      {/* XML 编辑器视图 */}
      {viewMode === 'xml' && (
        <div className="xml-editor-wrapper">
          <CodeEditor value={editorXml} dark={theme === 'dark'} onChange={handleXmlInput} />
        </div>
      )}

      {/* 属性面板拖拽手柄（面板折叠后显示 handlebar 图标，可拖拽/点击重新展开） */}
      <div
        className={`panel-resizer${showPanel ? '' : ' collapsed'}`}
        style={{ display: isModelView ? '' : 'none' }}
        title={showPanel ? '拖拽调整宽度（拖到最小宽度以下将关闭面板）' : '点击或拖拽展开属性面板'}
        onMouseDown={onResizeStart}
      >
        {!showPanel && (
          <svg xmlns="http://www.w3.org/2000/svg" width="9" height="64" viewBox="0 0 9 64" className="handlebar-icon">
            <path fillRule="evenodd" d="M.343 32L6 26.343V1.5a1.5 1.5 0 113 0v61a1.5 1.5 0 11-3 0V37.657L.343 32z" />
          </svg>
        )}
      </div>

      {/* 属性面板挂载点 */}
      <div
        id={panelId}
        className="bpmn-properties-panel"
        style={{ display: showPanel && isModelView ? '' : 'none', width: panelWidth }}
      />
    </div>
  );
}
