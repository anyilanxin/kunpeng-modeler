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

import { xml } from '@codemirror/lang-xml';
import { EditorState } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, lineNumbers } from '@codemirror/view';
import { useEffect, useRef } from 'react';

interface CodeEditorProps {
  value?: string;
  readonly?: boolean;
  dark?: boolean;
  onChange?: (value: string) => void;
}

/**
 * XML 代码编辑器（CodeMirror 5.x → 6.x 封装，React 受控）
 * dark / readonly 变化走销毁重建（与 Vue 版 watch 语义一致）；
 * 外部 value 变化全量替换文档（内部编辑回灌时 doc 相同自动短路）
 */
export default function CodeEditor({ value = '', readonly = false, dark = false, onChange }: CodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  // onChange 经 ref 转发，避免 updateListener 闭包过期
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const extensions = [
      lineNumbers(),
      xml(),
      EditorView.lineWrapping,
      EditorState.readOnly.of(readonly),
      EditorView.theme({
        '&': { fontSize: '13px', height: '100%' },
        '.cm-scroller': { overflow: 'auto', fontFamily: "'Fira Code', 'Courier New', monospace" },
        '.cm-gutters': { borderRight: '1px solid #e2e8f0' },
      }),
      ...(dark ? [oneDark] : []),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          changeRef.current?.(update.state.doc.toString());
        }
      }),
    ];

    const view = new EditorView({
      state: EditorState.create({ doc: value, extensions }),
      parent: container,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // value 不进依赖：文档初值在创建时取一次，后续由下方同步 effect 维护
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark, readonly]);

  // 外部 value 变化同步进编辑器
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current === value) return;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: value },
    });
  }, [value]);

  return <div ref={containerRef} className="code-editor" />;
}
