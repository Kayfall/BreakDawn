import { useState, useLayoutEffect } from "react";

// Keep the outgoing content mounted until its CSS animation finishes.
export function useExit<T>(value: T) {
  const [previous, remember] = useState(value);
  const closing = !value && !!previous;
  useLayoutEffect(() => {
    if (!closing || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      remember(value);
      return;
    }
    // Fallback for disabled or interrupted animations.
    const timer = window.setTimeout(() => remember(value), 300);
    return () => clearTimeout(timer);
  }, [closing, value]);
  return [
    value || previous,
    {
      "data-closing": closing || undefined,
      onAnimationEnd: (event: React.AnimationEvent) => {
        if (
          closing &&
          event.target === event.currentTarget &&
          !event.nativeEvent.pseudoElement
        )
          remember(value);
      },
    },
  ] as const;
}
