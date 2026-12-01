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

import { CloudServerOutlined } from '@ant-design/icons';

/**
 * Logo + 全息旋转环动画
 * Logo 上下浮动，外围两层圆环不同方向旋转
 */
export default function LogoHolo() {
  return (
    <div className="logo-container">
      <svg className="holo-ring" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="54" fill="none" stroke="#4080FF" strokeWidth="1.5" strokeDasharray="8 4 2 4 12 4" opacity="0.5" />
      </svg>
      <svg className="holo-ring holo-ring-2" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="48" fill="none" stroke="#165DFF" strokeWidth="1" strokeDasharray="20 6 4 6" opacity="0.35" />
      </svg>
      <div className="logo-box">
        <CloudServerOutlined />
      </div>
    </div>
  );
}
