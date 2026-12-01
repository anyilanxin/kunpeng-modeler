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

import { ArrowRightOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import FlowAnimation from '@/components/FlowAnimation';
import LogoHolo from '@/components/LogoHolo';
import { useTabsStore } from '@/stores/tabs';
import { createEmptyBpmn } from '@/utils/bpmn-templates';
import { createEmptyDmn } from '@/utils/dmn-templates';

const BPMN_CARD_ICON =
  '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M12.11 2l.086.002c.283.005.563.023.84.05.216.023.387.19.424.405l.273 1.585a.52.52 0 00.38.41 7.816 7.816 0 011.748.711.52.52 0 00.553-.024l1.302-.919a.484.484 0 01.585.015c.537.436 1.028.927 1.465 1.464.137.169.14.408.014.585l-.9 1.274a.52.52 0 00-.019.56c.32.556.575 1.154.753 1.784a.52.52 0 00.408.376l1.522.262a.484.484 0 01.403.425 9.956 9.956 0 01.05 1.29l-.002.071c-.008.239-.024.475-.048.71a.484.484 0 01-.403.424l-1.498.258a.522.522 0 00-.41.381 7.82 7.82 0 01-.75 1.823.52.52 0 00.021.557l.873 1.237a.484.484 0 01-.015.585 10.065 10.065 0 01-1.464 1.465.484.484 0 01-.585.014l-1.244-.878a.52.52 0 00-.55-.016 7.82 7.82 0 01-1.823.75.52.52 0 00-.381.41l-.258 1.497a.485.485 0 01-.425.404 10.06 10.06 0 01-2.07 0 .484.484 0 01-.424-.403l-.265-1.533a.521.521 0 00-.374-.398 7.796 7.796 0 01-.917-.321 7.807 7.807 0 01-.885-.425.52.52 0 00-.55.02l-1.266.893a.485.485 0 01-.585-.015 10.043 10.043 0 01-.77-.694l-.166-.17a10.08 10.08 0 01-.528-.6.484.484 0 01-.015-.585l.876-1.241a.52.52 0 00.02-.56 7.817 7.817 0 01-.758-1.82.52.52 0 00-.41-.378l-1.49-.257a.484.484 0 01-.405-.425 10.061 10.061 0 010-2.07.484.484 0 01.404-.425l1.491-.257a.52.52 0 00.41-.378c.173-.63.426-1.242.758-1.82a.52.52 0 00-.02-.56L4.22 6.284a.484.484 0 01.015-.585c.168-.207.344-.407.528-.6l.166-.17a10.021 10.021 0 01.77-.695.484.484 0 01.585-.014l1.27.896c.162.11.374.114.546.017a7.82 7.82 0 011.793-.73.52.52 0 00.382-.41l.266-1.536a.484.484 0 01.424-.404c.313-.032.627-.05.942-.053h.204zM12 6a6 6 0 100 12 6 6 0 000-12zm-2 3.135a1 1 0 011.64-.768l3.438 2.865a1 1 0 010 1.536l-3.438 2.865a1 1 0 01-1.64-.768z" fill="currentColor"/></svg>';
const DMN_CARD_ICON =
  '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M5 2.996a2 2 0 00-2 2l-.006 14.012a2 2 0 002 2h14a2 2 0 002-1.999L21 4.997a2 2 0 00-2-2.001H5zM11 11l7.994.008v2.996L11 13.996V11zm0-5.996l7.994.01v3.99L11 8.994v-3.99zm-6 0l4 .01v3.99l-4-.01v-3.99zm3.977 8.992L4.994 14v-2.996L8.977 11v2.996zM4.994 16l3.983-.004V19l-3.983.004V16zM11 19.004v-3.012l7.994.008v3.008L11 19.004z" fill="currentColor"/></svg>';

export default function HomeView() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  function createBpmn() {
    const store = useTabsStore.getState();
    store.openTab({
      type: 'bpmn',
      title: store.nextDefaultName('bpmn'),
      xml: createEmptyBpmn(),
    });
    navigate({ pathname: '/designer/bpmn' });
  }

  function createDmn() {
    const store = useTabsStore.getState();
    store.openTab({
      type: 'dmn',
      title: store.nextDefaultName('dmn'),
      xml: createEmptyDmn(),
    });
    navigate({ pathname: '/designer/dmn' });
  }

  return (
    <div className="home-view">
      <div className="welcome-hero">
        <LogoHolo />
        <h1 className="welcome-title">Process Modeler</h1>

        {/* 流程节点动画 */}
        <div className="hero-flow anim-in" style={{ ['--delay' as string]: '0.1s' }}>
          <FlowAnimation />
        </div>

        <p className="welcome-subtitle anim-in" style={{ ['--delay' as string]: '0.2s' }}>
          {t('home.subtitle')}
        </p>
      </div>

      <div className="welcome-actions">
        <div
          className="create-card bpmn anim-in"
          style={{ ['--delay' as string]: '0.3s' }}
          onClick={createBpmn}
        >
          <div className="card-icon">
            <span dangerouslySetInnerHTML={{ __html: BPMN_CARD_ICON }} />
          </div>
          <div className="card-body">
            <div className="card-title">{t('home.bpmnTitle')}</div>
            <div className="card-desc">{t('home.bpmnDesc')}</div>
          </div>
          <div className="card-arrow">
            <ArrowRightOutlined />
          </div>
        </div>

        <div
          className="create-card dmn anim-in"
          style={{ ['--delay' as string]: '0.4s' }}
          onClick={createDmn}
        >
          <div className="card-icon">
            <span dangerouslySetInnerHTML={{ __html: DMN_CARD_ICON }} />
          </div>
          <div className="card-body">
            <div className="card-title">{t('home.dmnTitle')}</div>
            <div className="card-desc">{t('home.dmnDesc')}</div>
          </div>
          <div className="card-arrow">
            <ArrowRightOutlined />
          </div>
        </div>
      </div>
    </div>
  );
}
