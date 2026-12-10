import { useEffect, type RefObject } from 'react';
import { keyframes } from '@emotion/react';
import type { Theme } from '@mui/material/styles';

/** A request to bring one marked element into view; `n` makes asking for the same one again count. */
export interface FocusRequest { key: string; n: number }

const glow = keyframes`
  0%, 65% { box-shadow: 0 0 0 2px var(--tt-focus), 0 0 16px var(--tt-focus-glow); background-color: var(--tt-focus-bg); }
  100% { box-shadow: 0 0 0 2px transparent, 0 0 16px transparent; background-color: transparent; }
`;

/** Goes on the container: styles whichever element inside it is being pointed out. */
export const focusSx = (theme: Theme) => ({
  '--tt-focus': theme.palette.primary.main,
  '--tt-focus-glow': theme.alpha(theme.palette.primary.main, 0.45),
  '--tt-focus-bg': theme.alpha(theme.palette.primary.main, 0.12),
  '& .tt-focus': { animation: `${glow} 2.6s ease-out`, borderRadius: 1 },
  // After the glow the row stays marked, so it's still easy to find, until the next click elsewhere
  '& .tt-focused.tt-focused': {
    backgroundColor: 'var(--tt-focus-bg)',
    boxShadow: 'inset 3px 0 var(--tt-focus), 0 0 0 1px var(--tt-focus-glow)',
    borderRadius: 1,
  },
});

/**
 * Scrolls to the element marked `data-focus={request.key}` inside the container, makes it glow for a moment and
 * keeps it marked until the next click outside it.
 * The element may not be there yet (a tab that's still loading, a tree row about to open), so it keeps looking for
 * a few seconds.
 */
export function useFocusHighlight(root: RefObject<HTMLElement | null>, request: FocusRequest | null) {
  useEffect(() => {
    if (!request) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    let found: HTMLElement | null = null;
    const clear = (e: PointerEvent) => {
      if (found && !found.contains(e.target as Node)) { found.classList.remove('tt-focused'); document.removeEventListener('pointerdown', clear); }
    };
    const look = () => {
      const el = root.current?.querySelector<HTMLElement>(`[data-focus="${request.key}"]`);
      if (!el) {
        if (tries++ < 80) timer = setTimeout(look, 50);
        return;
      }
      root.current?.querySelectorAll('.tt-focused').forEach(x => x.classList.remove('tt-focused'));
      found = el;
      el.scrollIntoView({ behavior: 'instant', block: 'center' });
      el.classList.add('tt-focused');
      document.addEventListener('pointerdown', clear);
      el.classList.remove('tt-focus');
      void el.offsetWidth; // restart the animation when asked again
      el.classList.add('tt-focus');
      el.addEventListener('animationend', () => el.classList.remove('tt-focus'), { once: true });
    };
    timer = setTimeout(look, 0);
    return () => { clearTimeout(timer); document.removeEventListener('pointerdown', clear); };
  }, [root, request]);
}
