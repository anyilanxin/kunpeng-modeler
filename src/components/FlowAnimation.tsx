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

/**
 * 流程节点连线动画
 * 模拟 BPMN 流程：节点逐个亮起，光点沿连线传递
 */
const nodes = [
  { cx: 30, color: '#165DFF', delay: '0s' },
  { cx: 150, color: '#0ea5e9', delay: '0.6s' },
  { cx: 250, color: '#8b5cf6', delay: '1.2s' },
  { cx: 370, color: '#165DFF', delay: '1.8s' },
];

const segments = [
  { x1: 40, x2: 140, color: '#94bfff', dur: '2s', delay: '0.3s' },
  { x1: 160, x2: 240, color: '#7dd3fc', dur: '2s', delay: '0.9s' },
  { x1: 260, x2: 360, color: '#c4b5fd', dur: '2s', delay: '1.5s' },
];

export default function FlowAnimation() {
  return (
    <div className="flow-animation">
      <svg viewBox="0 0 400 40" className="flow-svg" preserveAspectRatio="xMidYMid meet">
        {/* 连接线 */}
        {segments.map((seg, i) => (
          <line
            key={`line-${i}`}
            x1={seg.x1}
            y1={20}
            x2={seg.x2}
            y2={20}
            stroke={seg.color}
            strokeWidth={2}
            opacity={0.25}
          />
        ))}
        {/* 光点沿连线流动 */}
        {segments.map((seg, i) => (
          <circle key={`particle-${i}`} cy={20} r={3} fill={seg.color}>
            <animate
              attributeName="cx"
              values={`${seg.x1};${seg.x2}`}
              dur={seg.dur}
              begin={seg.delay}
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="0;1;1;0"
              dur={seg.dur}
              begin={seg.delay}
              repeatCount="indefinite"
            />
          </circle>
        ))}
        {/* 节点 */}
        {nodes.map((node, i) => (
          <circle
            key={`node-${i}`}
            className="flow-node"
            cx={node.cx}
            cy={20}
            r={6}
            fill={node.color}
            style={{ animationDelay: node.delay }}
          />
        ))}
        {/* 节点外环 */}
        {nodes.map((node, i) => (
          <circle
            key={`ring-${i}`}
            className="flow-ring"
            cx={node.cx}
            cy={20}
            r={6}
            fill="none"
            stroke={node.color}
            strokeWidth={2}
            style={{ animationDelay: node.delay }}
          />
        ))}
      </svg>
    </div>
  );
}
