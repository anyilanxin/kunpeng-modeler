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

import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  CopyOutlined,
  ClearOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  selectActiveAllIssues,
  selectActiveIssues,
  selectActiveModelerRef,
  useLintIssuesStore,
  type ProblemItem,
} from '@/stores/lintIssues';
import {
  PROBLEMS_COLLAPSE_THRESHOLD,
  usePanelLayoutStore,
} from '@/stores/panelLayout';

type PanelTab = 'output' | 'problems';

/**
 * 当前激活 tab 的校验问题——消息列表用 activeIssues（清空后隐藏），
 * 数量统计用 activeAllIssues（清空消息不影响真实错误数）
 */
export default function ProblemsPanel({ height }: { height?: number }) {
  const { t } = useTranslation();

  const problems = useLintIssuesStore(selectActiveIssues);
  const allProblems = useLintIssuesStore(selectActiveAllIssues);
  const activeModelerRef = useLintIssuesStore(selectActiveModelerRef);
  const clearIssues = useLintIssuesStore((s) => s.clearIssues);

  const panelHeight = height ?? 220;
  const collapsed = usePanelLayoutStore((s) => s.problemsCollapsed);
  const closeProblems = usePanelLayoutStore((s) => s.closeProblems);
  const setProblemsHeight = usePanelLayoutStore((s) => s.setProblemsHeight);
  const setProblemsCollapsed = usePanelLayoutStore((s) => s.setProblemsCollapsed);

  /**
   * 当前激活的底部 tab：
   * - output：仅输出错误消息，不触发画布红色标注，不污染元素属性面板
   * - problems：显示所有错误的详细信息，同时激活画布 lint 标注（红色圆圈）与元素属性面板错误提示
   *
   * 切换到 problems 才调用 linting.activate()，离开 problems（切到 output）则调用 linting.deactivate()。
   */
  const [activeTab, setActiveTab] = useState<PanelTab>('output');
  // activeTab 的 ref 版本：供 effect 回调读取最新值
  const activeTabRef = useRef<PanelTab>('output');
  activeTabRef.current = activeTab;

  const errorCount = allProblems.filter((p) => p.severity === 'error').length;
  const warnCount = allProblems.filter((p) => p.severity === 'warning').length;

  // output tab 的消息列表是否为空（含 dismissed 后变空的情况）
  const isOutputEmpty = problems.length === 0;
  // problems tab 是否为空（真正无错误）
  const isProblemsEmpty = allProblems.length === 0;

  /** 点击错误项：滚动并选中对应的画布元素 */
  function handleItemClick(item: ProblemItem) {
    const modeler = useLintIssuesStore.getState().modelerRefs[useLintIssuesStore.getState().activeTabId];
    if (!item.id || !modeler) return;
    try {
      const linting = modeler.getModeler?.()?.get('linting');
      if (linting?.showError) {
        linting.showError({ id: item.id, message: item.message, category: item.severity });
      }
    } catch {
      // ignore
    }
  }

  /** 激活画布错误标注（红色圆圈）+ 元素属性面板错误提示 */
  function activateAnnotations() {
    try {
      const modeler = selectActiveModelerRef(useLintIssuesStore.getState());
      const linting = modeler?.getModeler?.()?.get('linting');
      linting?.activate?.();
    } catch {
      // ignore
    }
  }

  /** 停用画布错误标注 */
  function deactivateAnnotations() {
    try {
      const modeler = selectActiveModelerRef(useLintIssuesStore.getState());
      const linting = modeler?.getModeler?.()?.get('linting');
      linting?.deactivate?.();
    } catch {
      // ignore
    }
  }

  /** 切换 tab：仅 problems tab 才激活画布标注 */
  function switchTab(tab: PanelTab) {
    if (activeTab === tab) return;
    setActiveTab(tab);
    if (tab === 'problems') {
      // 延迟一帧，确保 modeler 已就绪
      requestAnimationFrame(activateAnnotations);
    } else {
      deactivateAnnotations();
    }
  }

  // activeTab / modeler 引用变化时，确保画布标注与当前 tab 一致
  useEffect(() => {
    const modeler = activeModelerRef;
    if (!modeler) return;
    // modeler 就绪后，按当前 tab 同步标注状态
    if (activeTabRef.current === 'problems') {
      requestAnimationFrame(activateAnnotations);
    } else {
      deactivateAnnotations();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModelerRef]);

  // 折叠时停用画布标注；展开时若当前在 problems tab 则重新激活
  useEffect(() => {
    if (collapsed) {
      deactivateAnnotations();
    } else if (activeTabRef.current === 'problems') {
      requestAnimationFrame(activateAnnotations);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collapsed]);

  /**
   * 通知画布容器尺寸已变化，触发 bpmn-js 重新适配视口。
   * 底部面板高度变化会挤压中间画布区域，必须显式调用 refreshCanvas()
   * 否则 diagram-js 视口计算会错位（canvas.resized 不会自动触发）。
   */
  function notifyCanvasResize() {
    // refreshCanvas 内部已包一帧延迟，确保 DOM 高度更新后才执行
    selectActiveModelerRef(useLintIssuesStore.getState())?.refreshCanvas?.();
  }

  // 面板挂载（StatusBar 打开）：面板出现挤压画布，需触发 resize 让画布适配新尺寸
  useEffect(() => {
    notifyCanvasResize();
    return () => {
      // 面板关闭时停用画布标注，避免红色圆圈残留
      deactivateAnnotations();
      document.removeEventListener('mousemove', onResizeMove);
      document.removeEventListener('mouseup', onResizeEnd);
      document.body.classList.remove('problems-resizing');
      // 面板卸载（StatusBar 关闭）：画布重新扩大，需触发 resize 适配
      notifyCanvasResize();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ============== 顶部拖拽手柄：调整面板高度 ============== */
  const dragState = useRef({ startY: 0, startHeight: 0, pendingCollapse: false });
  const heightRef = useRef(panelHeight);
  heightRef.current = panelHeight;

  function onResizeMove(e: MouseEvent) {
    // 面板在底部，向下拖（delta 正）→ 高度变小
    const delta = e.clientY - dragState.current.startY;
    const newHeight = dragState.current.startHeight - delta;
    if (newHeight < PROBLEMS_COLLAPSE_THRESHOLD) {
      // 低于阈值：标记折叠，不再继续缩矮
      dragState.current.pendingCollapse = true;
      return;
    }
    dragState.current.pendingCollapse = false;
    setProblemsHeight(newHeight);
  }

  function onResizeEnd() {
    document.removeEventListener('mousemove', onResizeMove);
    document.removeEventListener('mouseup', onResizeEnd);
    document.body.classList.remove('problems-resizing');
    if (dragState.current.pendingCollapse) {
      dragState.current.pendingCollapse = false;
      setProblemsCollapsed(true);
    }
    // 拖拽结束（无论折叠还是调整高度），画布尺寸已变化，需要重新适配视口
    notifyCanvasResize();
  }

  function onResizeStart(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragState.current = { startY: e.clientY, startHeight: heightRef.current, pendingCollapse: false };
    document.body.classList.add('problems-resizing');
    document.addEventListener('mousemove', onResizeMove);
    document.addEventListener('mouseup', onResizeEnd);
  }

  /**
   * 折叠态手柄的点击/拖拽入口：
   * - 点击（无显著移动）：展开到 PROBLEMS_COLLAPSE_THRESHOLD
   * - 拖拽：从阈值高度开始向上拖拽调整
   */
  const collapsedDrag = useRef({ startY: 0 });

  function onCollapsedDragMove(e: MouseEvent) {
    const delta = e.clientY - collapsedDrag.current.startY;
    // 向上拖（delta 负）→ 高度变大
    const newHeight = PROBLEMS_COLLAPSE_THRESHOLD - delta;
    if (newHeight >= PROBLEMS_COLLAPSE_THRESHOLD) {
      setProblemsHeight(newHeight);
    }
  }

  function onCollapsedDragEnd() {
    document.removeEventListener('mousemove', onCollapsedDragMove);
    document.removeEventListener('mouseup', onCollapsedDragEnd);
    document.body.classList.remove('problems-resizing');
    // 从折叠态展开后面板占据空间，画布尺寸变化，需要重新适配视口
    notifyCanvasResize();
  }

  function onCollapsedMouseDown(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    collapsedDrag.current.startY = e.clientY;
    // 先展开到阈值高度，再接管 mousemove 实时调整
    setProblemsCollapsed(false);
    setProblemsHeight(PROBLEMS_COLLAPSE_THRESHOLD);
    document.body.classList.add('problems-resizing');
    document.addEventListener('mousemove', onCollapsedDragMove);
    document.addEventListener('mouseup', onCollapsedDragEnd);
  }

  /** 清空当前 tab 校验结果（走 store） */
  function handleClear() {
    clearIssues();
  }

  /** 复制全部错误信息到剪贴板 */
  async function handleCopy() {
    if (isOutputEmpty) return;
    const text = problems
      .map((p) => {
        const sev = p.severity === 'error' ? 'Error' : 'Warning';
        const loc = p.source ? ` [${p.source}${p.line ? `:${p.line}` : ''}]` : '';
        return `${sev}${loc}: ${p.message}`;
      })
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // 剪贴板不可用时静默忽略
    }
  }

  /** 问题列表条目（output / problems 两个 tab 共用渲染） */
  function renderList(items: ProblemItem[]) {
    return (
      <ul className="pp-list">
        {items.map((item, idx) => (
          <li
            key={idx}
            className={`pp-item ${item.severity}`}
            onClick={() => handleItemClick(item)}
          >
            <span className="pp-item-icon">
              {item.severity === 'error' ? <CloseCircleOutlined /> : <WarningOutlined />}
            </span>
            <span className="pp-item-msg">{item.message}</span>
            {item.source && (
              <span className="pp-item-source">
                {item.source}
                {item.line ? `:${item.line}` : ''}
              </span>
            )}
          </li>
        ))}
      </ul>
    );
  }

  // 折叠态：仅一条带 handlebar 图标的拖拽手柄（高度 PROBLEMS_COLLAPSED_HEIGHT）
  if (collapsed) {
    return (
      <div
        className="pp-collapsed-bar"
        title={t('problems.dragToResize')}
        onMouseDown={onCollapsedMouseDown}
      >
        {/* handlebar 图标：竖向 path 旋转 90° 适配横向手柄，绝对定位居中溢出显示 */}
        <svg xmlns="http://www.w3.org/2000/svg" width="9" height="64" viewBox="0 0 9 64" className="pp-collapsed-icon">
          <path
            fillRule="evenodd"
            d="M.343 32L6 26.343V1.5a1.5 1.5 0 113 0v61a1.5 1.5 0 11-3 0V37.657L.343 32z"
          />
        </svg>
      </div>
    );
  }

  // 展开态：完整面板
  return (
    <div className="problems-panel" style={{ height: `${panelHeight}px` }}>
      {/* 顶部拖拽手柄：上下拖动调整面板高度 */}
      <div className="pp-resizer" onMouseDown={onResizeStart} title={t('problems.dragToResize')} />

      {/* 标题栏 */}
      <div className="pp-header">
        {/* 左侧：tab 切换（错误数量由底部 StatusBar 统一显示，这里不再重复） */}
        <div className="pp-tabs">
          <button
            className={`pp-tab${activeTab === 'output' ? ' pp-tab-active' : ''}`}
            onClick={() => switchTab('output')}
          >
            {t('problems.tabOutput')}
          </button>
          <button
            className={`pp-tab${activeTab === 'problems' ? ' pp-tab-active' : ''}`}
            onClick={() => switchTab('problems')}
          >
            {t('problems.tabProblems')}
          </button>
        </div>

        {/* 右侧：操作按钮（仅 output tab 显示 copy/clear，关闭按钮始终显示） */}
        <div className="pp-actions">
          {/* 复制错误信息（仅 output tab 且非空时显示） */}
          {activeTab === 'output' && !isOutputEmpty && (
            <button className="pp-icon-btn" title={t('problems.copy')} onClick={() => void handleCopy()}>
              <CopyOutlined />
            </button>
          )}
          {/* 清空错误信息（仅 output tab 且非空时显示） */}
          {activeTab === 'output' && !isOutputEmpty && (
            <button className="pp-icon-btn" title={t('problems.clear')} onClick={handleClear}>
              <ClearOutlined />
            </button>
          )}
          {/* 关闭 */}
          <button className="pp-icon-btn" title={t('problems.close')} onClick={closeProblems}>
            <CloseOutlined />
          </button>
        </div>
      </div>

      {/* 内容区：根据 tab 切换 */}
      <div className="pp-body">
        {activeTab === 'output' ? (
          <>
            {/* 清空消息后：列表为空但实际仍有错误 */}
            {isOutputEmpty && allProblems.length > 0 ? (
              <div className="pp-empty">
                <WarningOutlined className="pp-empty-icon pp-empty-icon-warn" />
                <span>{t('problems.dismissedHint', { count: errorCount + warnCount })}</span>
              </div>
            ) : isOutputEmpty ? (
              <div className="pp-empty">
                <CheckCircleOutlined className="pp-empty-icon" />
                <span>{t('problems.outputEmpty')}</span>
              </div>
            ) : (
              renderList(problems)
            )}
          </>
        ) : isProblemsEmpty ? (
          <div className="pp-empty">
            <CheckCircleOutlined className="pp-empty-icon" />
            <span>{t('problems.empty')}</span>
          </div>
        ) : (
          renderList(allProblems)
        )}
      </div>
    </div>
  );
}
