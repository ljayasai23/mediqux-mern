import React, { useEffect } from 'react';

export default function Modal({
  show,
  onClose,
  title,
  size = 'md',
  children,
  footer,
}) {
  useEffect(() => {
    if (!show) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [show, onClose]);

  if (!show) return null;

  const sizeClass =
    size === 'xl'
      ? 'modal-xl'
      : size === 'lg'
      ? 'modal-lg'
      : size === 'sm'
      ? 'modal-sm'
      : '';

  return (
    <div
      className="react-modal-backdrop d-block"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className={`modal-dialog modal-dialog-scrollable ${sizeClass} my-4`}>
        <div className="modal-content shadow-lg">
          <div className="modal-header">
            <h5 className="modal-title d-flex align-items-center gap-2">{title}</h5>
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={onClose}
            />
          </div>
          <div className="modal-body">{children}</div>
          {footer && <div className="modal-footer">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
