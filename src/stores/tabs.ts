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

import { md5Of } from '@/utils/hash';
import { getLanguage } from '@/i18n';
import { removeFromManifest } from '@/services/modelFile';
import { create } from 'zustand';

export type ModelType = 'bpmn' | 'dmn';

/** 视图模式：图形建模 / XML 源码，每个 tab 独立持有 */
export type ViewMode = 'model' | 'xml';

/** 根据当前语言环境返回模型文件名前缀 */
function modelNamePrefix(): string {
  return getLanguage() === 'zh-CN' ? '模型' : 'diagram';
}

export interface ModelTab {
  /** 唯一 ID */
  id: string;
  /** 模型类型 */
  type: ModelType;
  /** 显示标题（文件名） */
  title: string;
  /** 当前 XML 内容 */
  xml: string;
  /** 磁盘文件内容的 MD5（最后一次保存/加载时的快照）；null 表示尚未写入磁盘 */
  diskMd5: string | null;
  /** 已保存的绝对路径（首次保存后赋值，后续保存直接写入此路径） */
  filePath?: string;
  /** 视图模式（图形建模 / XML 源码），每个 tab 独立 */
  viewMode: ViewMode;
}

let tabSeq = 0;

function nextTabId() {
  tabSeq += 1;
  return `tab-${Date.now()}-${tabSeq}`;
}

/**
 * 各类型已创建文件计数器（只增不减）
 * 用于生成默认文件名序号，与标题改名/关闭 tab 完全解耦：
 * 用户把「模型_1.bpmn」改名为「模型_11.bpmn」不会影响下一个新文件的序号。
 * 计数器从 0 开始，首次生成名称时若已有同类型 tab（例如从 manifest 恢复），
 * 会以现有最大序号对齐，避免重启后序号冲突。
 */
const nameCounters: Record<ModelType, number> = { bpmn: 0, dmn: 0 };

interface TabsState {
  tabs: ModelTab[];
  activeId: string;
  openTab: (
    tab: Omit<ModelTab, 'id' | 'diskMd5' | 'viewMode'> & {
      id?: string;
      diskMd5?: string | null;
      viewMode?: ViewMode;
    },
  ) => ModelTab;
  closeTab: (id: string) => void;
  closeAll: () => void;
  closeOthers: (keepId: string) => void;
  setActive: (id: string) => void;
  updateXml: (id: string, xml: string) => void;
  markSaved: (id: string) => void;
  markAllSaved: () => void;
  setViewMode: (id: string, mode: ViewMode) => void;
  toggleActiveViewMode: () => void;
  setTitle: (id: string, title: string) => void;
  setFilePath: (id: string, filePath: string) => void;
  nextDefaultName: (type: ModelType) => string;
}

export const useTabsStore = create<TabsState>()((set, get) => ({
  tabs: [],
  activeId: '',

  openTab: (tab) => {
    // 如果指定了 id 且已存在，直接激活
    if (tab.id) {
      const existing = get().tabs.find((t) => t.id === tab.id);
      if (existing) {
        set({ activeId: existing.id });
        return existing;
      }
    }
    const newTab: ModelTab = {
      id: tab.id ?? nextTabId(),
      type: tab.type,
      title: tab.title,
      xml: tab.xml,
      diskMd5: tab.diskMd5 ?? null,
      filePath: tab.filePath,
      viewMode: tab.viewMode ?? 'model',
    };
    set((state) => ({ tabs: [...state.tabs, newTab], activeId: newTab.id }));
    return newTab;
  },

  closeTab: (id) => {
    const { tabs, activeId } = get();
    const idx = tabs.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const tab = tabs[idx];
    const rest = tabs.filter((t) => t.id !== id);
    // 异步从清单移除（不阻塞 UI，不删物理文件）
    if (tab.filePath) {
      removeFromManifest(tab.filePath).catch(() => {});
    }
    // 如果关闭的是激活标签，激活相邻标签
    let nextActive = activeId;
    if (activeId === id) {
      nextActive = rest.length > 0 ? rest[Math.min(idx, rest.length - 1)].id : '';
    }
    set({ tabs: rest, activeId: nextActive });
  },

  closeAll: () => {
    const paths = get()
      .tabs.map((t) => t.filePath)
      .filter((p): p is string => !!p);
    set({ tabs: [], activeId: '' });
    paths.forEach((p) => removeFromManifest(p).catch(() => {}));
  },

  closeOthers: (keepId) => {
    const removed = get().tabs.filter((t) => t.id !== keepId);
    set({ tabs: get().tabs.filter((t) => t.id === keepId), activeId: keepId });
    removed.forEach((t) => {
      if (t.filePath) removeFromManifest(t.filePath).catch(() => {});
    });
  },

  setActive: (id) => set({ activeId: id }),

  updateXml: (id, xml) =>
    set((state) => ({
      // saved 由 diskMd5 自动派生，无需显式标记
      tabs: state.tabs.map((t) => (t.id === id ? { ...t, xml } : t)),
    })),

  markSaved: (id) =>
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === id ? { ...t, diskMd5: md5Of(t.xml) } : t)),
    })),

  markAllSaved: () =>
    set((state) => ({
      tabs: state.tabs.map((t) => ({ ...t, diskMd5: md5Of(t.xml) })),
    })),

  setViewMode: (id, mode) =>
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === id ? { ...t, viewMode: mode } : t)),
    })),

  toggleActiveViewMode: () => {
    const tab = get().tabs.find((t) => t.id === get().activeId);
    if (tab) {
      get().setViewMode(tab.id, tab.viewMode === 'model' ? 'xml' : 'model');
    }
  },

  setTitle: (id, title) =>
    set((state) => ({ tabs: state.tabs.map((t) => (t.id === id ? { ...t, title } : t)) })),

  setFilePath: (id, filePath) =>
    set((state) => ({ tabs: state.tabs.map((t) => (t.id === id ? { ...t, filePath } : t)) })),

  /**
   * 生成指定类型下一个默认文件名
   * 前缀取决于当前语言环境（中文→"模型"，英文→"diagram"），
   * 序号由独立计数器递增，不受 tab 改名/关闭影响。
   * 首次调用时若已有同类型 tab（如从 manifest 恢复），计数器会与现有最大序号对齐，
   * 避免重启后产生重名；之后只按计数器递增，改名不再干扰。
   */
  nextDefaultName: (type) => {
    const prefix = modelNamePrefix();
    const ext = type === 'bpmn' ? 'bpmn' : 'dmn';
    // 首次/恢复后对齐：扫描现有同类型 tab 的标题序号，取最大值兜底
    if (nameCounters[type] === 0) {
      const re = /(\d+)\.\w+$/;
      let max = 0;
      for (const tab of get().tabs) {
        if (tab.type !== type) continue;
        const m = tab.title.match(re);
        if (m) {
          const n = Number.parseInt(m[1], 10);
          if (!Number.isNaN(n) && n > max) max = n;
        }
      }
      nameCounters[type] = max;
    }
    nameCounters[type] += 1;
    return `${prefix}_${nameCounters[type]}.${ext}`;
  },
}));

/** 派生：当前激活 tab */
export function selectActiveTab(state: TabsState): ModelTab | null {
  return state.tabs.find((t) => t.id === state.activeId) ?? null;
}

/** 派生：当前激活 tab 的视图模式（无激活 tab 时默认 'model'） */
export function selectActiveViewMode(state: TabsState): ViewMode {
  return selectActiveTab(state)?.viewMode ?? 'model';
}

/** 判断指定 tab 是否已保存（内存 XML 的 MD5 与磁盘快照一致） */
export function isTabSaved(tabs: ModelTab[], id: string): boolean {
  const tab = tabs.find((t) => t.id === id);
  if (!tab) return true;
  return tab.diskMd5 !== null && md5Of(tab.xml) === tab.diskMd5;
}
