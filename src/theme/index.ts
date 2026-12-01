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
import type { ThemeConfig } from 'antd';

/** 品牌蓝（与历史 naive-ui 主题覆盖一致） */
const BRAND = {
  primary: '#165DFF',
  hover: '#4080FF',
  pressed: '#0E42D2',
} as const;

/** 明暗共用基础 token */
const sharedToken: ThemeConfig['token'] = {
  colorPrimary: BRAND.primary,
  colorInfo: BRAND.primary,
  colorLink: BRAND.primary,
  borderRadius: 6,
  fontFamily:
    'Inter, "SF Pro Display", "PingFang SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif',
};

/** 浅色主题：AntD 默认浅色 + 品牌色 */
const lightTheme: ThemeConfig = {
  token: { ...sharedToken },
};

/** 暗色主题：darkAlgorithm + 品牌色（表面色用 AntD 暗色默认中性黑） */
const darkTheme: ThemeConfig = {
  algorithm: theme.darkAlgorithm,
  token: { ...sharedToken },
};

/** 按实际暗色态构建 AntD 主题 */
export function buildTheme(isDark: boolean): ThemeConfig {
  return isDark ? darkTheme : lightTheme;
}
