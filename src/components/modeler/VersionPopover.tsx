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

import { AppstoreOutlined, CloseOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

interface VersionPopoverProps {
  onClose: () => void;
}

export default function VersionPopover({ onClose }: VersionPopoverProps) {
  const { t } = useTranslation();

  return (
    /* 透明遮罩：点击外部关闭 */
    <div className="version-popover-overlay" onClick={onClose}>
      {/* 悬浮卡片：阻止冒泡，避免点卡片内部误关闭 */}
      <div className="version-popover" onClick={(e) => e.stopPropagation()}>
        {/* 关闭按钮 */}
        <button className="vp-close" title={t('problems.close')} onClick={onClose}>
          <CloseOutlined />
        </button>

        {/* 产品名 + 版本号 */}
        <div className="vp-header">
          <div className="vp-logo">
            <AppstoreOutlined />
          </div>
          <div className="vp-title-block">
            <div className="vp-product">{t('about.productName')}</div>
            <div className="vp-version">
              {t('about.versionLabel')} {t('app.version')}
            </div>
          </div>
        </div>

        {/* 正文描述 */}
        <p className="vp-desc">{t('about.description')}</p>

        {/* 版权 */}
        <div className="vp-copyright">{t('about.copyright')}</div>
      </div>
    </div>
  );
}
