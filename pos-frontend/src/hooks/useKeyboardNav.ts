import { useEffect } from 'react';

export interface KeyNavHandlers {
  onArrowUp?: () => void;
  onArrowDown?: () => void;
  onArrowLeft?: () => void;
  onArrowRight?: () => void;
  onEnter?: () => void;
  onEscape?: () => void;
  onPay?: () => void;         // F12 or Space (when not typing in an input)
  onPunchKOT?: () => void;    // F9
  onCustomer?: () => void;    // F4
  onShift?: () => void;       // F2
}

export function useKeyboardNav(handlers: KeyNavHandlers, isModalOpen: boolean = false) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      const isInputFocused = activeTag === 'input' || activeTag === 'textarea';

      // Global keys (work even when typing if Esc or F-keys)
      if (e.key === 'Escape') {
        e.preventDefault();
        handlers.onEscape?.();
        return;
      }

      if (e.key === 'F12') {
        e.preventDefault();
        handlers.onPay?.();
        return;
      }

      if (e.key === 'F9') {
        e.preventDefault();
        handlers.onPunchKOT?.();
        return;
      }

      if (e.key === 'F4') {
        e.preventDefault();
        handlers.onCustomer?.();
        return;
      }

      if (e.key === 'F2') {
        e.preventDefault();
        handlers.onShift?.();
        return;
      }

      // If a modal is open or user is actively typing in an input, don't hijack arrows/enter
      if (isModalOpen || isInputFocused) {
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        handlers.onArrowUp?.();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handlers.onArrowDown?.();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlers.onArrowLeft?.();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handlers.onArrowRight?.();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handlers.onEnter?.();
      } else if (e.key === ' ' && !isInputFocused) {
        e.preventDefault();
        handlers.onPay?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlers, isModalOpen]);
}

