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

import { CheckCircleOutlined, CloseCircleOutlined, CodeOutlined, WarningOutlined } from '@ant-design/icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  selectActiveAllIssues,
  useLintIssuesStore,
} from '@/stores/lintIssues';
import { usePanelLayoutStore } from '@/stores/panelLayout';
import {
  isTabSaved,
  selectActiveTab,
  selectActiveViewMode,
  useTabsStore,
} from '@/stores/tabs';
import VersionPopover from './VersionPopover';

export default function StatusBar() {
  const { t } = useTranslation();

  const activeTab = useTabsStore(selectActiveTab);
  const viewMode = useTabsStore(selectActiveViewMode);
  const toggleView = useTabsStore((s) => s.toggleActiveViewMode);
  const tabs = useTabsStore((s) => s.tabs);
  const problems = useLintIssuesStore(selectActiveAllIssues);

  const showProblems = usePanelLayoutStore((s) => s.showProblems);
  const openProblems = usePanelLayoutStore((s) => s.openProblems);

  // 版本信息浮层开关
  const [showVersion, setShowVersion] = useState(false);
  function toggleVersion() {
    setShowVersion((v) => !v);
  }

  const isBpmn = activeTab?.type === 'bpmn';
  const isSaved = activeTab ? isTabSaved(tabs, activeTab.id) : true;

  // 视图切换按钮文字（显示"另一个视图"的名称）
  const toggleLabel = viewMode === 'model' ? t('statusbar.xmlView') : t('statusbar.modelView');
  const toggleTip = viewMode === 'model' ? t('statusbar.switchToXml') : t('statusbar.switchToModel');

  // 校验状态（来自当前 tab 的真实校验结果）
  const { errorCount, warnCount, hasErrors } = useMemo(
    () => ({
      errorCount: problems.filter((p) => p.severity === 'error').length,
      warnCount: problems.filter((p) => p.severity === 'warning').length,
      hasErrors: problems.length > 0,
    }),
    [problems],
  );

  if (!activeTab) return null;

  return (
    <div className="statusbar">
      {/* 视图切换 */}
      <button
        className={`seg view-toggle${viewMode === 'xml' ? ' active' : ''}`}
        title={toggleTip}
        onClick={toggleView}
      >
        <CodeOutlined className="vt-icon" />
        {toggleLabel}
      </button>

      {/* 保存状态 */}
      <div className="seg">
        <span className={`status-dot ${isSaved ? 'saved' : 'unsaved'}`} />
        {isSaved ? t('tabs.saved') : t('tabs.unsaved')}
      </div>

      {/* 规格 */}
      <div className="seg">{isBpmn ? 'BPMN 2.0' : 'DMN 1.3'}</div>

      {/* 校验报错（点击切换 Problems 面板，选中时阴影高亮） */}
      <div
        className={`seg seg-lint${showProblems ? ' active' : ''}`}
        title={t('statusbar.viewErrors')}
        onClick={openProblems}
      >
        {hasErrors ? (
          <>
            {errorCount > 0 && (
              <span className="lint-item lint-error">
                <CloseCircleOutlined className="lint-item-icon" />
                {errorCount}
              </span>
            )}
            {warnCount > 0 && (
              <span className="lint-item lint-warn">
                <WarningOutlined className="lint-item-icon" />
                {warnCount}
              </span>
            )}
          </>
        ) : (
          <span className="lint-ok">
            <CheckCircleOutlined className="lint-ok-icon" />
            {t('statusbar.noErrors')}
          </span>
        )}
      </div>

      {/* 中间留空 */}
      <div className="status-spacer" />

      {/* 版本信息：点击弹出版本详情浮层 */}
      <div
        className={`seg version-plain${showVersion ? ' active' : ''}`}
        title={t('about.productName')}
        onClick={toggleVersion}
      >
        {t('app.version')}
      </div>

      {/* 版本信息悬浮卡片 */}
      {showVersion && <VersionPopover onClose={() => setShowVersion(false)} />}
    </div>
  );
}
