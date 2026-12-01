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

import { useTranslation } from 'react-i18next';

import { useTabsStore } from '@/stores/tabs';
import HomeView from '@/views/HomeView';

/**
 * 设计器视图（阶段 1 骨架：画布区占位）
 * 阶段 2 接入 BpmnModeler / DmnModeler 内核实例与 XML 视图
 */
export default function DesignerView() {
  const { t } = useTranslation();
  const hasTabs = useTabsStore((s) => s.tabs.length > 0);

  // 无激活标签时，显示欢迎页
  if (!hasTabs) {
    return <HomeView />;
  }

  return (
    <div className="designer-view">
      {/* 中间画布（阶段 2：每个 tab 独立挂载 modeler 实例，随激活态切换可见性） */}
      <div className="canvas-wrapper">
        <div className="canvas-placeholder">{t('app.title')}</div>
      </div>
    </div>
  );
}
