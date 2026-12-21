import { useCallback, useEffect, useRef, useState } from 'react';

/** A success/error message that clears itself after `duration` ms (default 3s). */
export default function useFlashMessage(duration = 3000) {
  const [flash, setFlash] = useState(null);
  const timerRef = useRef(null);

  const show = useCallback(
    (type, text) => {
      clearTimeout(timerRef.current);
      setFlash({ type, text });
      timerRef.current = setTimeout(() => setFlash(null), duration);
    },
    [duration]
  );

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const showSuccess = useCallback((text) => show('success', text), [show]);
  const showError = useCallback((text) => show('error', text), [show]);

  return { flash, showSuccess, showError };
}
