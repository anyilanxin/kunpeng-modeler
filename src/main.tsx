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

import { createRoot } from 'react-dom/client';

import App from './App';
import '@/i18n';
import '@/styles/modeler-base.css';
import '@/styles/modeler-dark.css';
import '@/styles/modeler.css';
import '@/styles/ui.css';

// 捕获运行期错误，打印到 console
window.addEventListener('error', (event) => {
  console.error('[window error]', event.error ?? event.message);
});
window.addEventListener('unhandledrejection', (event) => {
  console.error('[unhandled rejection]', event.reason);
});

// 注：不包 StrictMode——dev 下双挂载会让 bpmn-js/dmn-js 内核做两次 attach/detach，
// 画布类组件对重复初始化敏感（Vue 版无双挂载行为，保持等价语义）
createRoot(document.getElementById('root')!).render(<App />);
