import { type ReactNode, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';

export function Tooltip({
  content,
  children,
}: {
  content: string;
  children: ReactNode;
}) {
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);

  const show = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setCoords({
      x: Math.max(72, Math.min(window.innerWidth - 72, rect.left + rect.width / 2)),
      y: rect.bottom + 8,
    });
  };

  const hide = () => setCoords(null);

  return (
    <span
      ref={triggerRef}
      className="inline-flex shrink-0"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {coords && (
              <motion.span
                initial={{ opacity: 0, y: 3, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 2, scale: 0.96 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                role="tooltip"
                style={{ left: coords.x, top: coords.y }}
                className="mf-glass pointer-events-none fixed z-[80] -translate-x-1/2 whitespace-nowrap rounded-[var(--mf-radius-sm)] px-2.5 py-1 text-[11px] font-medium text-[var(--mf-text)]"
              >
                {content}
              </motion.span>
            )}
          </AnimatePresence>,
          document.body
        )}
    </span>
  );
}
