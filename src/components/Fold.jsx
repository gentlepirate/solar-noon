import { useId, useState } from 'react';

/**
 * 折叠面板：默认收起，点标题行展开 / 收起（aria-expanded + aria-controls）。
 * 收起时不渲染内容（DOM 更小、页面更紧凑），展开状态只存在组件内部，不上浮到 App。
 * summary 可以是任意节点（文字、徽标 + 标题等）；hint 是标题行右端的操作提示（「调整 / 收起」）。
 */
export default function Fold({ className = '', summary, hint, children, defaultOpen = false, panelProps }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const hintText = hint === true ? (open ? '收起' : '调整') : hint;
  const rootClass = 'fold' + (open ? ' is-open' : '') + (className ? ' ' + className : '');
  return (
    <div className={rootClass}>
      <button type="button" className="fold-btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <span className="fold-summary">{summary}</span>
        {hintText ? <span className="fold-hint">{hintText}</span> : null}
        <span className="fold-caret" aria-hidden="true" />
      </button>
      {open && (
        <div className="fold-panel" id={id} {...panelProps}>
          {children}
        </div>
      )}
    </div>
  );
}
