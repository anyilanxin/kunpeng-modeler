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

import {
  DmnPropertiesPanelModule,
  DmnPropertiesProviderModule,
  KunpengPropertiesProviderModule,
} from '@kunpeng-io/dmn-js-properties-panel';
// CSS（diagram-js 表面 + 组件皮肤，须在 diagram-js.css 之后引入；图标全部内联 SVG 无字体图标）
import 'diagram-js/assets/diagram-js.css';
import '@kunpeng-io/dmn-js/styles';
import '@kunpeng-io/dmn-js-toolbar/styles';
import '@kunpeng-io/dmn-js-properties-panel/dist/assets/properties-panel.css';
// DMN 核心（@kunpeng-io 新内核：根命名导出 Modeler；kunpeng 扩展内置、下钻 overview 自带）
import { Modeler as DmnJs } from '@kunpeng-io/dmn-js';
// 内核悬浮工具栏插件（撤销/重做/重置/缩放；宿主动作经 dmnToolbar.actions）
import { DmnToolbarModule } from '@kunpeng-io/dmn-js-toolbar';
// 内核双语词典（config 通道——构造期语言装配，见包头条注释；DI 整替被默认模块 __init__ 早捕获否决）
import { dmnI18nConfig } from '@kunpeng-io/bpm-i18n';
// 第三方扩展模块
import gridModule from 'diagram-js-grid';

import CodeEditor from '@/components/CodeEditor';
// 本地工具
import { createEmptyDmn } from '@/utils/dmn-templates';

/** 宿主暴露给外部的建模器能力 */
export interface DmnModelerApi {
  importXML: (xml: string) => Promise<void>;
  saveXML: () => Promise<string | undefined>;
  getModeler: () => DmnJs | null;
  refreshCanvas: () => void;
}

interface DmnModelerProps {
  ref?: Ref<DmnModelerApi>;
  xml?: string;
  lang?: string;
  theme?: 'dark' | 'light';
  showPanel?: boolean;
  panelWidth?: number;
  viewMode?: 'model' | 'xml';
  /** 非激活 tab：容器 display:none（v-show 语义，内核实例保留） */
  hidden?: boolean;
  onChange?: (xml: string) => void;
  onUpdatePanelWidth?: (width: number) => void;
  onUpdateShowPanel?: (val: boolean) => void;
}

const DEFAULT_PANEL_WIDTH = 340;

export default function DmnModeler({
  ref,
  xml = '',
  lang = 'zh-CN',
  theme = 'light',
  showPanel = true,
  panelWidth = DEFAULT_PANEL_WIDTH,
  viewMode = 'model',
  hidden = false,
  onChange,
  onUpdatePanelWidth,
  onUpdateShowPanel,
}: DmnModelerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const modelerRef = useRef<DmnJs | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 初始化代际：主题/语言重建时，让在途的旧 init 在 await 之后自动退出
  const genRef = useRef(0);
  // 拖拽手柄的 document 级监听卸载函数（组件卸载时兜底清理）
  const detachDragRef = useRef<(() => void) | null>(null);

  // 属性面板挂载 ID
  const [panelId] = useState(() => `dmn-properties-${Math.random().toString(36).slice(2, 8)}`);

  // 当前 XML 内容（模型态由 saveAndEmit 持续序列化刷新；重建 Modeler 时作为内容来源）
  const currentXmlRef = useRef<string | null>(null);
  if (currentXmlRef.current === null) currentXmlRef.current = xml || createEmptyDmn();
  // 仅驱动 CodeEditor 受控值的状态（进入 XML 视图 / 编辑器输入时更新）
  const [editorXml, setEditorXml] = useState(currentXmlRef.current);

  // 下钻视图（决策表/字面/Boxed）是否打开：编辑器层盖画布，属性面板让位
  const [drillOpen, setDrillOpen] = useState(false);
  // resize 监听闭包需读到最新值
  const drillOpenRef = useRef(drillOpen);
  drillOpenRef.current = drillOpen;
  // 属性面板仅在 DRD 视图下显示
  const showProperty = !drillOpen;

  // 回调经 ref 转发，避免事件总线 / document 级监听捕获过期闭包
  const callbacksRef = useRef({ onChange, onUpdatePanelWidth, onUpdateShowPanel });
  callbacksRef.current = { onChange, onUpdatePanelWidth, onUpdateShowPanel };

  function saveAndEmit() {
    const modeler = modelerRef.current;
    if (!modeler) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      try {
        const result = await modeler.saveXML();
        currentXmlRef.current = result.xml;
        callbacksRef.current.onChange?.(result.xml);
      } catch (error) {
        console.error('[DmnModeler] saveXML failed', error);
      }
    }, 300);
  }

  /**
   * 通知 DMN-js 重新计算画布尺寸并适配视图
   * 参照 AnYiDmnDesigner 的 handleReZoom + resizeCanvas
   */
  function fitViewport() {
    if (!modelerRef.current) return;
    setTimeout(() => {
      try {
        const canvas = modelerRef.current?.get('canvas') as any;
        if (!canvas) return;
        canvas.resized();
        canvas.zoom('fit-viewport', 'auto');
      } catch {
        // ignore
      }
    }, 50);
  }

  /**
   * 窗口大小变化时通知 dmn-js 重新计算画布尺寸
   * 参照 AnYiBpmnDesignerKunpeng.vue 的 resizeCanvas()
   */
  function resizeCanvas() {
    if (!modelerRef.current) return;
    // 隐藏的 tab 不处理 resize（display:none 时尺寸为 0，切回时由 refreshCanvas 校正）
    const container = containerRef.current;
    if (container && container.offsetParent === null) return;
    if (resizeTimerRef.current) clearTimeout(resizeTimerRef.current);
    resizeTimerRef.current = setTimeout(() => {
      // 下钻视图打开时编辑器层盖画布，无需调整画布尺寸
      if (drillOpenRef.current) return;
      try {
        const canvas = modelerRef.current?.get('canvas') as any;
        if (!canvas) return;
        canvas.resized();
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
      DmnPropertiesPanelModule,
      DmnPropertiesProviderModule,
      KunpengPropertiesProviderModule,
      gridModule,
      DmnToolbarModule,
    ];

    // 新内核单画布门面：DRD 常驻，决策表/字面/Boxed 经 DmnViews 内部下钻，
    // config 平铺（不再按 drd/decisionTable/literalExpression/common 分视图装配）
    const config: any = {
      container: canvasEl,
      // 工具栏插件：重置画布用宿主模板（保 kunpeng 扩展命名空间标记）
      dmnToolbar: {
        resetXml: () => createEmptyDmn(),
      },
      dmnI18n: dmnI18nConfig(kernelLocale),
      additionalModules,
      propertiesPanel: {
        parent: `#${panelId}`,
      },
    };

    // 暗色主题渲染配置
    if (theme === 'dark') {
      config.dmnRenderer = {
        defaultFillColor: '#1a1a1a',
        defaultStrokeColor: '#FFF',
      };
    }

    const modeler = new DmnJs(config);
    modelerRef.current = modeler;

    // 命令栈变化 → 序列化上抛（DRD 与下钻视图编辑统一入口）
    modeler.on('commandStack.changed', saveAndEmit);
    // import 路径（工具栏重置/程序导入）不在 commandStack.changed 覆盖内，
    // 挂 import.done 统一序列化同步 tab xml（初始导入触发一次，幂等无害）
    modeler.on('import.done', saveAndEmit);

    // 下钻视图开合：编辑器层盖画布，属性面板同步让位/复位（anyi 迁移同款）
    modeler.on('dmnViews.opened', () => {
      drillOpenRef.current = true;
      setDrillOpen(true);
    });
    modeler.on('dmnViews.closed', () => {
      drillOpenRef.current = false;
      setDrillOpen(false);
    });

    // 加载初始内容（取最新 XML：模型态已由 saveAndEmit 同步，XML 视图态保留编辑器内容）
    const initialXml = currentXmlRef.current || createEmptyDmn();
    currentXmlRef.current = initialXml;
    modeler.importXML(initialXml).then(() => {
      if (!alive()) return;
      // 延迟执行 fit-viewport，确保容器尺寸已就绪
      fitViewport();
    }).catch((error) => {
      console.error('[DmnModeler] importXML failed', error);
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
    };
    // panelId 随组件实例稳定；saveAndEmit/resizeCanvas 内部均经 ref 读取实时状态
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, lang]);

  // 视图模式切换
  const prevViewModeRef = useRef(viewMode);
  useEffect(() => {
    const prev = prevViewModeRef.current;
    prevViewModeRef.current = viewMode;
    if (viewMode === 'xml' && prev === 'model') {
      void syncXmlFromModeler();
    } else if (viewMode === 'model' && prev === 'xml') {
      // canvas 之前被隐藏，恢复后需要重新计算尺寸
      void syncXmlToModeler();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  /** 切换到 XML 视图前，先从 modeler 序列化最新内容到编辑器 */
  async function syncXmlFromModeler() {
    const modeler = modelerRef.current;
    if (!modeler) return;
    try {
      const result = await modeler.saveXML();
      currentXmlRef.current = result.xml;
      setEditorXml(result.xml);
    } catch (error) {
      console.error('[DmnModeler] syncXmlFromModeler failed', error);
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
      fitViewport();
    } catch (error) {
      console.error('[DmnModeler] syncXmlToModeler failed', error);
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
    } catch (error) {
      console.error('[DmnModeler] importXML failed', error);
    }
  }

  async function saveXML(): Promise<string | undefined> {
    const modeler = modelerRef.current;
    if (!modeler) return undefined;
    try {
      const result = await modeler.saveXML();
      currentXmlRef.current = result.xml;
      return result.xml;
    } catch (error) {
      console.error('[DmnModeler] saveXML failed', error);
      return undefined;
    }
  }

  // 句柄只建一次：各方法内部均经 ref 读取实时状态，避免每次渲染 null↔实例来回写 store
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useImperativeHandle(ref, () => ({ importXML, saveXML, getModeler: () => modelerRef.current, refreshCanvas: fitViewport }), []);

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
    <div ref={containerRef} className="dmn-modeler-container" style={{ display: hidden ? 'none' : undefined }}>
      {/* 模型画布（v-show 语义：内核实例常驻，仅切可见性） */}
      <div ref={canvasRef} className="dmn-canvas" style={{ display: isModelView ? '' : 'none' }} />

      {/* XML 编辑器视图 */}
      {viewMode === 'xml' && (
        <div className="xml-editor-wrapper">
          <CodeEditor value={editorXml} dark={theme === 'dark'} onChange={handleXmlInput} />
        </div>
      )}

      {/* 属性面板拖拽手柄（面板折叠后显示 handlebar 图标，可拖拽/点击重新展开） */}
      <div
        className={`panel-resizer${showPanel ? '' : ' collapsed'}`}
        style={{ display: showProperty && isModelView ? '' : 'none' }}
        title={showPanel ? '拖拽调整宽度（拖到最小宽度以下将关闭面板）' : '点击或拖拽展开属性面板'}
        onMouseDown={onResizeStart}
      >
        {!showPanel && (
          <svg xmlns="http://www.w3.org/2000/svg" width="9" height="64" viewBox="0 0 9 64" className="handlebar-icon">
            <path fillRule="evenodd" d="M.343 32L6 26.343V1.5a1.5 1.5 0 113 0v61a1.5 1.5 0 11-3 0V37.657L.343 32z" />
          </svg>
        )}
      </div>

      {/* 属性面板挂载点（仅在 DRD 视图下显示） */}
      <div
        id={panelId}
        className="dmn-properties-panel"
        style={{ display: showPanel && showProperty && isModelView ? '' : 'none', width: panelWidth }}
      />
    </div>
  );
}
