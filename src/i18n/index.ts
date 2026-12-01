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

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en';
import zhCN from './locales/zh-CN';
import zhTW from './locales/zh-TW';

export type AppLanguage = 'zh-CN' | 'zh-TW' | 'en';

/** 语言持久化 key（index.html FOUC 脚本同源） */
export const LANG_STORAGE_KEY = 'kunpeng-lang';

export const supportLanguages: { key: AppLanguage; label: string }[] = [
  { key: 'zh-CN', label: '简体中文' },
  { key: 'zh-TW', label: '繁體中文' },
  { key: 'en', label: 'English' },
];

const APP_LANGUAGES: AppLanguage[] = ['zh-CN', 'zh-TW', 'en'];

/** 浏览器语言标签 → 应用语言（zh-hant/tw/hk/mo → 繁體，en → 英文，其余回落默认） */
function fromBrowserTag(tag: string): AppLanguage | undefined {
  const lower = tag.toLowerCase();
  if (lower.startsWith('zh')) {
    return lower.includes('hant') || /[-_](tw|hk|mo)/.test(lower) ? 'zh-TW' : 'zh-CN';
  }
  if (lower.startsWith('en')) {
    return 'en';
  }
  return undefined;
}

/** 语言检测：持久化值 → 浏览器语言 → VITE_DEFAULT_LOCALE → zh-CN */
function detectLanguage(): AppLanguage {
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    if (stored && (APP_LANGUAGES as string[]).includes(stored)) {
      return stored as AppLanguage;
    }
    for (const tag of navigator.languages ?? []) {
      const matched = fromBrowserTag(tag);
      if (matched) return matched;
    }
  } catch {
    // localStorage / Navigator 不可用时落默认
  }
  return (import.meta.env.VITE_DEFAULT_LOCALE as AppLanguage) || 'zh-CN';
}

i18n.use(initReactI18next).init({
  resources: {
    'zh-CN': { translation: zhCN },
    'zh-TW': { translation: zhTW },
    en: { translation: en },
  },
  lng: detectLanguage(),
  fallbackLng: 'en',
  // React 已负责转义，关闭 i18next 的二次转义
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export default i18n;

export function getLanguage(): string {
  return i18n.language;
}

/** 切换语言：持久化 + 同步 html.lang 与 document.title */
export function setLanguage(lng: AppLanguage) {
  i18n.changeLanguage(lng);
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lng);
  } catch {
    // 存储不可用时仅本次会话生效
  }
  const htmlLang = lng === 'zh-CN' ? 'zh-CN' : lng === 'zh-TW' ? 'zh-TW' : 'en';
  document.documentElement.setAttribute('lang', htmlLang);
  document.title = i18n.t('app.title');
}

// 初始同步标题与 html.lang（FOUC 脚本已先行设置，这里以词典实际值兜底）
document.title = i18n.t('app.title');
