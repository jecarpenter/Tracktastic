import { useState } from 'react';
import { Box, Checkbox, type CheckboxProps, type SxProps, type Theme } from '@mui/material';
import { keyframes } from '@emotion/react';

// Little rewards for ticking things off: the box pops and throws sparks, the text gets struck
// through, a finished achievement shines, and a finished goal rains confetti.
// Celebrations only follow the player's own ticks, never data arriving from the API.

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const noMotion = { '@media (prefers-reduced-motion: reduce)': { animation: 'none' } };

let lastTick = 0;
/** Call when the player ticks something, so the completion it causes gets celebrated. */
export const markTick = () => { lastTick = Date.now(); };
const tickedJustNow = () => Date.now() - lastTick < 1500;

const pop = keyframes`
  0% { transform: scale(1); }
  35% { transform: scale(1.45) rotate(-10deg); }
  65% { transform: scale(0.9); }
  100% { transform: scale(1); }
`;
const fly = keyframes`
  0% { transform: translate(-50%, -50%) rotate(var(--a)) translateX(4px) scale(1); opacity: 1; }
  100% { transform: translate(-50%, -50%) rotate(var(--a)) translateX(var(--d)) scale(0.2); opacity: 0; }
`;
const ring = keyframes`
  0% { transform: translate(-50%, -50%) scale(0.4); opacity: 0.8; }
  100% { transform: translate(-50%, -50%) scale(1.9); opacity: 0; }
`;
const shine = keyframes`
  0% { transform: translateX(-100%); opacity: 1; }
  80% { opacity: 1; }
  100% { transform: translateX(100%); opacity: 0; }
`;
const glow = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(102, 187, 106, 0.7); }
  100% { box-shadow: 0 0 0 14px rgba(102, 187, 106, 0); }
`;
const fall = keyframes`
  0% { transform: translate3d(0, -10vh, 0) rotate(0deg); opacity: 1; }
  85% { opacity: 1; }
  100% { transform: translate3d(var(--x), 105vh, 0) rotate(var(--r)); opacity: 0; }
`;

const SPARK_COLORS = ['success.main', 'primary.main', 'success.light', 'primary.light'];

/** A ring and a spray of sparks around whatever it sits in (which needs position: relative). */
export function Burst({ size = 1 }: { size?: number }) {
  if (reduced()) return null;
  const sparks = Array.from({ length: 10 }, (_, i) => ({ a: i * 36 + (i % 2 ? 12 : 0), d: (i % 2 ? 16 : 24) * size }));
  return (
    // Spans, so it can sit inside text
    <Box component="span" aria-hidden sx={{ display: 'block', position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1 }}>
      <Box component="span" sx={{
        display: 'block', position: 'absolute', left: '50%', top: '50%', width: 26 * size, height: 26 * size, borderRadius: '50%',
        border: 2, borderColor: 'success.main', opacity: 0, animation: `${ring} .5s ease-out forwards`,
      }} />
      {sparks.map(({ a, d }, i) => (
        <Box component="span" key={i} sx={{
          display: 'block', position: 'absolute', left: '50%', top: '50%', width: 5, height: 5, borderRadius: i % 3 ? '50%' : '1px',
          bgcolor: SPARK_COLORS[i % SPARK_COLORS.length], opacity: 0,
          '--a': `${a}deg`, '--d': `${d}px`,
          animation: `${fly} .6s cubic-bezier(.2,.7,.3,1) forwards`,
        }} />
      ))}
    </Box>
  );
}

/** A checkbox that pops and sparks when the player ticks it. Takes the same props as Checkbox. */
export function TickBox({ onChange, sx, ...rest }: CheckboxProps) {
  const [bursts, setBursts] = useState(0);
  return (
    <Box component="span" sx={{ position: 'relative', display: 'inline-flex', flex: 'none' }}>
      <Checkbox
        {...rest}
        onChange={e => {
          if (e.target.checked) { markTick(); setBursts(n => n + 1); }
          onChange?.(e, e.target.checked);
        }}
        sx={[bursts ? { '&.Mui-checked svg': { animation: `${pop} .45s ease-out`, ...noMotion } } : {}, ...(Array.isArray(sx) ? sx : [sx])] as SxProps<Theme>}
      />
      {bursts > 0 && <Burst key={bursts} />}
    </Box>
  );
}

/** Strike-through that draws itself left to right. Put it on an inline element. */
export const strikeSx = (done: boolean): SxProps<Theme> => ({
  ...(done && { color: 'text.secondary' }),
  backgroundImage: 'linear-gradient(currentColor, currentColor)',
  backgroundRepeat: 'no-repeat',
  backgroundPosition: '0 55%',
  backgroundSize: done ? '100% 1px' : '0% 1px',
  boxDecorationBreak: 'clone',
  WebkitBoxDecorationBreak: 'clone',
  transition: 'background-size .35s ease-out, color .35s',
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
});

/**
 * Returns a number that changes each time `done` turns true because of the player's tick (0 before that).
 * Use it as a `key` so the celebration replays.
 */
export function useCelebrate(done: boolean, scope: string | number = '') {
  const [prev, setPrev] = useState({ done, scope });
  const [at, setAt] = useState(0);
  if (done !== prev.done || scope !== prev.scope) {
    setPrev({ done, scope });
    // A different scope (e.g. switching to another goal) is not a completion
    if (done && scope === prev.scope && tickedJustNow()) setAt(n => n + 1);
  }
  return at;
}

/** A light sweep across a finished card, plus a green pulse round its edge. Parent needs position: relative. */
export function Shine() {
  if (reduced()) return null;
  return (
    <Box aria-hidden sx={{
      position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', borderRadius: 'inherit', zIndex: 1,
      animation: `${glow} .9s ease-out`,
    }}>
      <Box sx={{
        position: 'absolute', inset: 0, opacity: 0,
        background: 'linear-gradient(100deg, transparent 20%, rgba(102,187,106,.28) 45%, rgba(255,214,120,.35) 50%, rgba(102,187,106,.28) 55%, transparent 80%)',
        animation: `${shine} .9s ease-out forwards`,
      }} />
    </Box>
  );
}

const CONFETTI_COLORS = ['#e8b54a', '#ffd778', '#66bb6a', '#a5d6a7', '#ef8f5b', '#9fb7ff'];

/** Confetti over the whole window for a finished goal. */
export function Confetti() {
  const [pieces] = useState(() => Array.from({ length: 90 }, (_, i) => ({
    left: Math.random() * 100,
    x: (Math.random() - 0.5) * 30,
    r: 360 + Math.random() * 720,
    delay: Math.random() * 0.5,
    dur: 1.8 + Math.random() * 1.4,
    w: 6 + Math.random() * 6,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  })));
  if (reduced()) return null;
  return (
    <Box aria-hidden sx={{ position: 'fixed', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 2000 }}>
      {pieces.map((p, i) => (
        <Box key={i} sx={{
          position: 'absolute', top: 0, left: `${p.left}%`, width: p.w, height: p.w * 0.45, bgcolor: p.color,
          borderRadius: i % 4 ? '1px' : '50%', opacity: 0,
          '--x': `${p.x}vw`, '--r': `${p.r}deg`,
          animation: `${fall} ${p.dur}s cubic-bezier(.25,.6,.4,1) ${p.delay}s forwards`,
        }} />
      ))}
    </Box>
  );
}

/** A finished row: a light green wash with a green edge, so done reads at a glance. Merge into a list row's sx. */
/** Each item with its state worked out once, finished ones last (in their order otherwise). */
export const doneLast = <T, S extends { done: boolean }>(items: T[], state: (item: T) => S) =>
  items.map(item => ({ item, st: state(item) })).sort((a, b) => Number(a.st.done) - Number(b.st.done));

export const doneRowSx = (done: boolean) => (theme: Theme) => (done ? {
  backgroundColor: theme.alpha(theme.palette.success.main, 0.1),
  boxShadow: `inset 3px 0 ${theme.palette.success.main}`,
} : {});
