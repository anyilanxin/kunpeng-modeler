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

import { App as AntdApp, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import zhTW from 'antd/locale/zh_TW';
import enUS from 'antd/locale/en_US';
import type { Locale } from 'antd/es/locale';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { HashRouter, Route, Routes } from 'react-router-dom';

import CssVarsBridge from '@/components/CssVarsBridge';
import ModelerLayout from '@/layouts/ModelerLayout';
import { useIsDark } from '@/stores/theme';
import { buildTheme } from '@/theme';
import DesignerView from '@/views/DesignerView';
import HomeView from '@/views/HomeView';

import type { AppLanguage } from '@/i18n';

/** i18n 语言 → AntD locale */
function antdLocaleOf(lng: string): Locale {
  if (lng === 'zh-CN') return zhCN;
  if (lng === 'zh-TW') return zhTW;
  return enUS;
}

/** 同步 Tauri 原生窗口标题栏主题（macOS 走自定义命令，其他平台走 setTheme） */
async function syncWindowTheme(dark: boolean, retries = 5) {
  const isMac = navigator.userAgent.includes('Mac');
  for (let i = 0; i <= retries; i++) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      if (isMac) {
        // macOS 只走原生 NSWindow appearance（tauri 的 setTheme 设的是
        // NSApplication appearance，会覆盖窗口级且对默认原生标题栏不一定生效）
        await invoke('set_titlebar_dark', { dark });
      } else {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        const win = getCurrentWindow();
        await win.setTheme(dark ? 'dark' : 'light');
      }
      return;
    } catch {
      // IPC 未就绪或浏览器模式，重试
      if (i < retries) {
        await new Promise((r) => setTimeout(r, 300 * (i + 1)));
      }
    }
  }
}

export default function App() {
  const isDark = useIsDark();
  const { i18n } = useTranslation();

  // 主题落 DOM：html.dark（内核画布暗色覆盖选择器）+ data-theme（新 CSS 变量）+
  // body 底色（接管 FOUC 脚本的临时底色）+ Tauri 原生窗口标题栏
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.dataset.theme = isDark ? 'dark' : 'light';
    document.body.style.background = isDark ? '#141414' : '';
    void syncWindowTheme(isDark);
  }, [isDark]);

  return (
    <ConfigProvider locale={antdLocaleOf(i18n.language as AppLanguage)} theme={buildTheme(isDark)}>
      {/* 将 AntD 设计令牌同步到 :root 的 --app-* 变量，供自定义 chrome 复用 */}
      <CssVarsBridge />
      <AntdApp>
        <HashRouter>
          <Routes>
            <Route element={<ModelerLayout />}>
              <Route index element={<HomeView />} />
              <Route path="designer/:type" element={<DesignerView />} />
            </Route>
          </Routes>
        </HashRouter>
      </AntdApp>
    </ConfigProvider>
  );
}
