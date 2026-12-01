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

import { theme } from 'antd';
import { useEffect } from 'react';

/**
 * 主题变量桥接器
 *
 * 必须作为 ConfigProvider 的子组件渲染（theme.useToken() 取当前上下文 token）。
 *
 * 此组件负责把 AntD 设计令牌同步到 :root 的 --app-* CSS 变量上，
 * 供非 AntD 组件（标题栏、状态栏、画布工具栏等自定义 chrome）通过
 * var(--app-body-color) 等方式复用，做到主题统一。
 * （Vue 时代为 naive-ui 的 --naive-* 变量，React 迁移统一更名为 --app-*）
 */
export default function CssVarsBridge() {
  const { token } = theme.useToken();

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--app-body-color', token.colorBgLayout);
    root.style.setProperty('--app-text-color', token.colorText);
    root.style.setProperty('--app-text-color-2', token.colorTextSecondary);
    root.style.setProperty('--app-text-color-3', token.colorTextTertiary);
    root.style.setProperty('--app-card-color', token.colorBgContainer);
    root.style.setProperty('--app-border-color', token.colorBorderSecondary);
    root.style.setProperty('--app-popover-color', token.colorBgElevated);
    root.style.setProperty('--app-modal-color', token.colorBgElevated);
    root.style.setProperty('--app-input-color', token.colorBgContainer);
    root.style.setProperty('--app-table-color', token.colorBgContainer);
    root.style.setProperty('--app-hover-color', token.controlItemBgHover);
    root.style.setProperty('--app-action-color', token.colorFillSecondary);
    root.style.setProperty('--app-divider-color', token.colorSplit);
    root.style.setProperty('--app-tab-color', token.colorFillQuaternary);
    root.style.setProperty('--app-icon-color', token.colorTextDescription ?? token.colorTextTertiary);
    root.style.setProperty('--app-icon-color-hover', token.colorText);
    root.style.setProperty('--app-pressed-color', token.controlItemBgActive);
    // 主色（品牌蓝）同步到 :root，供非 AntD 组件复用
    root.style.setProperty('--app-primary-color', token.colorPrimary);
    root.style.setProperty('--app-primary-color-hover', token.colorPrimaryHover);
    root.style.setProperty('--app-primary-color-pressed', token.colorPrimaryActive);
  }, [token]);

  // 仅做主题变量同步，不渲染任何 DOM
  return null;
}
