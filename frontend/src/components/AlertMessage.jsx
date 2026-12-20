import React from 'react';

export default function AlertMessage({ alert, onDismiss }) {
  if (!alert || !alert.message) return null;

  return (
    <div
      className={`alert alert-${alert.type || 'info'} alert-dismissible fade show alert-fixed`}
      role="alert"
    >
      <span>{alert.message}</span>
      {onDismiss && (
        <button
          type="button"
          className="btn-close"
          aria-label="Close"
          onClick={onDismiss}
        />
      )}
    </div>
  );
}
