import { useLayoutEffect, useRef } from 'react';

/**
 * Ref that always holds the latest value. Lets effects call the newest callback without
 * listing it as a dependency (and without re-running when the parent re-renders).
 */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
