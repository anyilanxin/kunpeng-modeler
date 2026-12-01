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

const STORAGE_KEY = 'kunpeng-panel-width';
const PROBLEMS_HEIGHT_KEY = 'kunpeng-problems-height';

/** 属性面板默认宽度 */
export const DEFAULT_PANEL_WIDTH = 340;

/** 允许的最大宽度上限（绝对值，实际还要与屏幕 70% 取小者） */
const MAX_PANEL_WIDTH = 2000;

/** Problems 面板默认高度 */
export const DEFAULT_PROBLEMS_HEIGHT = 220;
/** Problems 面板最小高度（低于此值触发折叠） */
export const MIN_PROBLEMS_HEIGHT = 30;
/** Problems 面板最大高度（不超过视口 70%） */
const MAX_PROBLEMS_HEIGHT = 800;
/**
 * 折叠阈值 = 内容标题栏（34px）的三倍。
 * 拖拽低于此高度自动折叠；从折叠态首次展开恢复到此高度。
 */
export const PROBLEMS_COLLAPSE_THRESHOLD = 102;
/** 折叠态：仅保留拖拽手柄条的高度 */
export const PROBLEMS_COLLAPSED_HEIGHT = 3;

/**
 * 从 localStorage 读取上次保存的属性面板宽度，
 * 校验失败则返回默认宽度。
 */
function loadStoredWidth(): number {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null) {
      const w = Number.parseInt(stored, 10);
      if (Number.isFinite(w) && w >= DEFAULT_PANEL_WIDTH && w <= MAX_PANEL_WIDTH) {
        return w;
      }
    }
  } catch {
    // localStorage 不可用时忽略
  }
  return DEFAULT_PANEL_WIDTH;
}

/**
 * 从 localStorage 读取上次保存的 Problems 面板高度，
 * 校验失败则返回默认高度。
 */
function loadStoredProblemsHeight(): number {
  try {
    const stored = localStorage.getItem(PROBLEMS_HEIGHT_KEY);
    if (stored !== null) {
      const h = Number.parseInt(stored, 10);
      if (Number.isFinite(h) && h >= MIN_PROBLEMS_HEIGHT && h <= MAX_PROBLEMS_HEIGHT) {
        return h;
      }
    }
  } catch {
    // localStorage 不可用时忽略
  }
  return DEFAULT_PROBLEMS_HEIGHT;
}

interface PanelLayoutState {
  panelWidth: number;
  setPanelWidth: (w: number) => void;
  resetPanelWidth: () => void;

  problemsHeight: number;
  setProblemsHeight: (h: number) => void;

  problemsCollapsed: boolean;
  setProblemsCollapsed: (val: boolean) => void;

  /** 属性面板开关（会话态，不持久化） */
  showPanel: boolean;
  setShowPanel: (val: boolean) => void;
  togglePanel: () => void;

  /** Problems 面板开关（会话态，不持久化） */
  showProblems: boolean;
  /** 从 StatusBar 打开：恢复展开态并重置到初始高度 */
  openProblems: () => void;
  closeProblems: () => void;
}

export const usePanelLayoutStore = create<PanelLayoutState>()((set, get) => ({
  panelWidth: loadStoredWidth(),

  setPanelWidth: (w) => {
    const clamped = Math.max(
      DEFAULT_PANEL_WIDTH,
      Math.min(w, Math.min(MAX_PANEL_WIDTH, window.innerWidth * 0.7)),
    );
    set({ panelWidth: clamped });
    try {
      localStorage.setItem(STORAGE_KEY, String(clamped));
    } catch {
      // ignore
    }
  },

  resetPanelWidth: () => {
    set({ panelWidth: DEFAULT_PANEL_WIDTH });
    try {
      localStorage.setItem(STORAGE_KEY, String(DEFAULT_PANEL_WIDTH));
    } catch {
      // ignore
    }
  },

  problemsHeight: loadStoredProblemsHeight(),

  setProblemsHeight: (h) => {
    const clamped = Math.max(
      MIN_PROBLEMS_HEIGHT,
      Math.min(h, Math.min(MAX_PROBLEMS_HEIGHT, window.innerHeight * 0.4)),
    );
    set({ problemsHeight: clamped });
    try {
      localStorage.setItem(PROBLEMS_HEIGHT_KEY, String(clamped));
    } catch {
      // ignore
    }
  },

  problemsCollapsed: false,
  setProblemsCollapsed: (val) => set({ problemsCollapsed: val }),

  showPanel: true,
  setShowPanel: (val) => set({ showPanel: val }),
  togglePanel: () => set((state) => ({ showPanel: !state.showPanel })),

  showProblems: false,
  openProblems: () => {
    set({ showProblems: true, problemsCollapsed: false });
    get().setProblemsHeight(PROBLEMS_COLLAPSE_THRESHOLD);
  },
  closeProblems: () => set({ showProblems: false }),
}));
