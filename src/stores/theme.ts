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

const STORAGE_KEY = 'kunpeng-theme-mode';

export type ThemeMode = 'light' | 'dark' | 'auto';

/**
 * 从 localStorage 读取上次保存的主题偏好，
 * 如果没有记录则默认跟随系统（auto）。
 */
function loadStoredMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'auto') {
      return stored;
    }
  } catch {
    // localStorage 不可用时忽略
  }
  return 'auto';
}

/** 当前系统是否偏好暗色 */
function systemPrefersDark(): boolean {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

interface ThemeState {
  /** 用户选择的主题模式（light / dark / auto） */
  mode: ThemeMode;
  /** 系统偏好的实时反映（auto 模式下跟随它） */
  systemDark: boolean;
  setMode: (mode: ThemeMode) => void;
  /** 快捷切换：在 light / dark 之间来回切（auto 视当前实际效果决定） */
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeState>()((set, get) => ({
  mode: loadStoredMode(),
  systemDark: systemPrefersDark(),

  setMode: (mode) => {
    set({ mode });
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // 忽略写入失败
    }
  },

  toggleTheme: () => {
    const { mode, systemDark } = get();
    const effectiveDark = mode === 'dark' || (mode === 'auto' && systemDark);
    get().setMode(effectiveDark ? 'light' : 'dark');
  },
}));

/** 实际是否暗色（auto 模式下跟随系统）——跨模块派生，供 buildTheme / 布局消费 */
export function selectIsDark(state: ThemeState): boolean {
  if (state.mode === 'auto') return state.systemDark;
  return state.mode === 'dark';
}

/** 便捷 hook：实际暗色态 */
export function useIsDark(): boolean {
  return useThemeStore(selectIsDark);
}

// 监听系统主题变化（仅在 auto 模式下影响 isDark）
if (typeof window !== 'undefined' && window.matchMedia) {
  window
    .matchMedia('(prefers-color-scheme: dark)')
    .addEventListener('change', (e) => {
      useThemeStore.setState({ systemDark: e.matches });
    });
}
