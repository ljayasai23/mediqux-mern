import { useState, useCallback, useRef } from 'react';

export function useAlert(timeout = 5000) {
  const [alert, setAlert] = useState(null);
  const timerRef = useRef(null);

  const dismissAlert = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setAlert(null);
  }, []);

  const showAlert = useCallback(
    (message, type = 'info') => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setAlert({ message, type });
      timerRef.current = setTimeout(() => {
        setAlert(null);
      }, timeout);
    },
    [timeout]
  );

  return { alert, showAlert, dismissAlert };
}
