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

import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import ProblemsPanel from '@/components/modeler/ProblemsPanel';
import StatusBar from '@/components/modeler/StatusBar';
import TitleBar from '@/components/modeler/TitleBar';
import { loadSavedFiles, openModelFile } from '@/services/modelFile';
import { usePanelLayoutStore } from '@/stores/panelLayout';
import { useTabsStore } from '@/stores/tabs';
import { md5Of } from '@/utils/hash';

/** 判断是否在 Tauri 桌面环境中运行 */
function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export default function ModelerLayout() {
  const { i18n } = useTranslation();
  const navigate = useNavigate();

  const showProblems = usePanelLayoutStore((s) => s.showProblems);
  const problemsHeight = usePanelLayoutStore((s) => s.problemsHeight);
  const hasTabs = useTabsStore((s) => s.tabs.length > 0);

  /** 把一个模型文件打开为标签并跳转到设计器（运行期双击新文件时复用） */
  async function openFileAsTab(filePath: string) {
    const tabsStore = useTabsStore.getState();
    // 已打开同路径的文件：直接激活，避免重复标签
    const existing = tabsStore.tabs.find((t) => t.filePath === filePath);
    if (existing) {
      tabsStore.setActive(existing.id);
      navigate({ pathname: `/designer/${existing.type}` });
      return;
    }
    const data = await openModelFile(filePath);
    if (!data) return;
    tabsStore.openTab({
      type: data.type,
      title: data.title,
      xml: data.xml,
      filePath: data.filePath,
      diskMd5: md5Of(data.xml),
    });
    navigate({ pathname: `/designer/${data.type}` });
  }

  // 启动时处理 OS 级文件打开（双击关联文件启动）+ 已保存文件恢复 + 运行期再打开监听
  useEffect(() => {
    let disposed = false;
    let unlistenOpenedFiles: (() => void) | null = null;

    (async () => {
      // 1) 始终恢复 manifest（直接打开 / 双击文件打开两种场景都需要）
      let restoredAny = false;
      try {
        const files = await loadSavedFiles();
        if (disposed) return;
        for (const f of files) {
          useTabsStore.getState().openTab({
            type: f.type,
            title: f.title,
            xml: f.xml,
            filePath: f.filePath,
            diskMd5: md5Of(f.xml),
          });
          restoredAny = true;
        }
      } catch {
        // 浏览器模式或首次启动，忽略
      }

      // 2) 消费操作系统传入的待打开文件（双击 .bpmn/.dmn 启动本应用）
      let openedFromOs: string[] = [];
      if (isTauri()) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          openedFromOs = await invoke<string[]>('take_opened_files');
        } catch {
          // 命令不可用，忽略
        }
      }

      if (disposed) return;

      if (openedFromOs.length > 0) {
        // 双击文件打开：逐个处理，复用 openFileAsTab 的去重/激活逻辑
        for (const p of openedFromOs) {
          await openFileAsTab(p);
        }
      } else if (restoredAny) {
        // 直接打开且有恢复的文件：激活第一个恢复的 tab
        const firstTab = useTabsStore.getState().tabs[0];
        navigate({ pathname: `/designer/${firstTab.type}` });
      }

      // 3) 订阅运行期再次打开文件（应用已运行时双击新文件）
      if (isTauri()) {
        try {
          const { listen } = await import('@tauri-apps/api/event');
          const unlisten = await listen<string[]>('opened-files', (event) => {
            const paths = event.payload ?? [];
            void Promise.all(paths.map((p) => openFileAsTab(p)));
          });
          unlistenOpenedFiles = unlisten;
        } catch {
          // 忽略
        }
      }
    })();

    return () => {
      disposed = true;
      unlistenOpenedFiles?.();
      unlistenOpenedFiles = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 语言变化时同步 Tauri 窗口标题（后续可扩展窗口标题随语言；当前保持词典侧同步）
  useEffect(() => {
    document.title = i18n.t('app.title');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  return (
    <div className="modeler-layout">
      {/* 上：顶部导航 */}
      <TitleBar />

      {/* 中：画布 + 属性面板（占据剩余空间，底部高度变化时自然收缩） */}
      <div className="layout-body">
        <Outlet />
      </div>

      {/* 下：底部导航（ProblemsPanel + StatusBar，始终在底部） */}
      <div className="layout-footer">
        {/* Problems 面板（底部弹出，挤压画布向上；折叠态仅显示手柄条，组件不卸载） */}
        {hasTabs && showProblems && <ProblemsPanel height={problemsHeight} />}

        {/* 底部状态栏（有标签时才显示） */}
        {hasTabs && <StatusBar />}
      </div>
    </div>
  );
}
