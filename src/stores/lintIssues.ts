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

import { create } from 'zustand';

/**
 * 单条校验问题
 */
export interface ProblemItem {
  severity: 'error' | 'warning';
  message: string;
  source?: string;
  line?: number;
  /** 关联的画布元素 id，用于点击跳转 */
  id?: string;
}

/**
 * 校验问题集中管理 store。
 *
 * 背景：ProblemsPanel / StatusBar 在 ModelerLayout 层渲染，
 * 而 modeler 实例与 @lint 事件由 DesignerView（路由子组件）持有，
 * 两者为兄弟节点，无法直接传递。
 * 因此用全局 store 打通：DesignerView 写入，StatusBar / ProblemsPanel 读取。
 */
interface LintIssuesState {
  /** tabId -> 问题列表 */
  issuesByTab: Record<string, ProblemItem[]>;
  /**
   * tabId -> 是否已清空消息显示（用户手动清空 ProblemsPanel 列表）。
   * 清空只隐藏消息详情，不影响 StatusBar 错误数量统计；下次 lint 更新自动恢复。
   */
  dismissedByTab: Record<string, boolean>;
  /** tabId -> modeler 组件引用（用于点击错误项跳转画布元素） */
  modelerRefs: Record<string, any>;
  /** 当前激活 tabId */
  activeTabId: string;

  setActiveTab: (tabId: string) => void;
  /** 注册某个 tab 的 modeler 组件引用 */
  setModelerRef: (tabId: string, el: any) => void;
  /** 写入指定 tab 的校验结果（替换）。lint 有新结果时自动恢复消息显示。 */
  setIssues: (tabId: string, items: ProblemItem[]) => void;
  /** 清空指定 tab 的消息显示（不删除实际校验结果，错误数量保留） */
  clearIssues: (tabId?: string) => void;
  /** 清空全部 tab 的消息显示（不删除实际校验结果） */
  clearAll: () => void;
}

export const useLintIssuesStore = create<LintIssuesState>()((set, get) => ({
  issuesByTab: {},
  dismissedByTab: {},
  modelerRefs: {},
  activeTabId: '',

  setActiveTab: (tabId) => set({ activeTabId: tabId }),

  setModelerRef: (tabId, el) =>
    set((state) => {
      const refs = { ...state.modelerRefs };
      if (el) {
        refs[tabId] = el;
      } else {
        delete refs[tabId];
      }
      return { modelerRefs: refs };
    }),

  setIssues: (tabId, items) =>
    set((state) => ({
      issuesByTab: { ...state.issuesByTab, [tabId]: items },
      dismissedByTab: { ...state.dismissedByTab, [tabId]: false },
    })),

  clearIssues: (tabId) => {
    const id = tabId ?? get().activeTabId;
    if (id) {
      set((state) => ({ dismissedByTab: { ...state.dismissedByTab, [id]: true } }));
    }
  },

  clearAll: () =>
    set((state) => {
      const dismissed: Record<string, boolean> = {};
      for (const id of Object.keys(state.issuesByTab)) {
        dismissed[id] = true;
      }
      return { dismissedByTab: dismissed };
    }),
}));

/** 稳定空数组：selector 兜底值必须保持引用稳定，否则 useSyncExternalStore 会无限重渲染 */
const EMPTY_ISSUES: ProblemItem[] = [];

/** 派生：当前激活 tab 的全部问题（含数量统计用，不受清空影响） */
export function selectActiveAllIssues(state: LintIssuesState): ProblemItem[] {
  return state.issuesByTab[state.activeTabId] ?? EMPTY_ISSUES;
}

/** 派生：当前激活 tab 的问题列表（消息显示用，清空后返回空） */
export function selectActiveIssues(state: LintIssuesState): ProblemItem[] {
  if (state.dismissedByTab[state.activeTabId]) return EMPTY_ISSUES;
  return state.issuesByTab[state.activeTabId] ?? EMPTY_ISSUES;
}

/** 派生：当前激活 tab 的 modeler 组件引用 */
export function selectActiveModelerRef(state: LintIssuesState): any {
  return state.modelerRefs[state.activeTabId] ?? null;
}
