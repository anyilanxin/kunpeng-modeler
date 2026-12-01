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

import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// eslint-disable-next-line n/prefer-global/process
const HOST = process.env.TAURI_DEV_HOST;
// 应用版本唯一来源：package.json 的 version 字段，编译期注入为 __APP_VERSION__
const APP_VERSION = (
  JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8')) as {
    version: string;
  }
).version;

// https://vitejs.dev/config/
export default defineConfig(
  async () =>
    ({
      define: {
        __APP_VERSION__: JSON.stringify(APP_VERSION),
      },
      plugins: [react()],
      resolve: {
        alias: {
          // eslint-disable-next-line unicorn/prefer-module
          '@': resolve(__dirname, 'src'),
        },
      },
      clearScreen: false,
      server: {
        port: 1420,
        strictPort: true,
        host: HOST || false,
        hmr: HOST
          ? {
              protocol: 'ws',
              HOST,
              port: 1421,
            }
          : undefined,
        watch: {
          ignored: ['**/src-tauri/**'],
        },
      },
    }) as any,
);
