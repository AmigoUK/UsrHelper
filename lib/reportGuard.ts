import { useLayoutEffect, useRef } from 'preact/hooks';

// Evaluate at navigation time so mutable canvas edits and active text boxes count.
export function useReportGuard(changed: (baseline: string | null) => boolean) {
  const saved = useRef<string | null>(null);
  useLayoutEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!changed(saved.current)) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  });
  return { saved };
}
