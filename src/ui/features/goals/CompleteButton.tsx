import { useEffect, useRef, useState } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { keyframes } from '@emotion/react';
import TrophyIcon from '@mui/icons-material/EmojiEvents';
import CheckIcon from '@mui/icons-material/CheckCircle';
import { Burst, Confetti } from '../../shared/celebrate';

// The button a finished goal shows: it glows while it waits, and pressing it sinks, rings a chime,
// throws sparks and confetti, then hands over to the Completed page.

const breathe = keyframes`
  0%, 100% { box-shadow: 0 0 0 0 rgba(232, 181, 74, .55), 0 6px 18px rgba(0, 0, 0, .35); }
  50% { box-shadow: 0 0 0 10px rgba(232, 181, 74, 0), 0 6px 24px rgba(232, 181, 74, .35); }
`;
const sweep = keyframes`
  0%, 55% { transform: translateX(-120%) skewX(-20deg); }
  100% { transform: translateX(220%) skewX(-20deg); }
`;
const stamp = keyframes`
  0% { transform: scale(.94); }
  45% { transform: scale(1.05); }
  100% { transform: scale(1); }
`;
const wobble = keyframes`
  0%, 100% { transform: rotate(0) scale(1); }
  30% { transform: rotate(-14deg) scale(1.25); }
  60% { transform: rotate(10deg) scale(1.1); }
`;
const noMotion = { '@media (prefers-reduced-motion: reduce)': { animation: 'none' } };

/** A short rising chime, made on the spot so there's no sound file to load. Quiet, and silent if audio is unavailable. */
function chime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audio = new Ctx();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const at = audio.currentTime + i * 0.09;
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.09, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + (i === 3 ? 0.9 : 0.35));
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + 1);
    });
    setTimeout(() => audio.close(), 1500);
  } catch { /* no sound, no problem */ }
}

interface Props {
  goalName: string;
  /** Called once the celebration has played. */
  onComplete: () => void;
}

export default function CompleteButton({ goalName, onComplete }: Props) {
  const [pressed, setPressed] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const press = () => {
    if (pressed) return;
    setPressed(true);
    chime();
    // Long enough to enjoy the confetti, short enough not to wait on it
    timer.current = window.setTimeout(onComplete, 1900);
  };

  return (
    <Box sx={{ position: 'relative', mt: 2 }}>
      {pressed && <Confetti />}
      <ButtonBase
        onClick={press}
        disabled={pressed}
        aria-label={`Mark ${goalName} complete`}
        sx={theme => ({
          position: 'relative', overflow: 'hidden', width: '100%', borderRadius: 2, py: 1.25, px: 2.5, gap: 1.25,
          justifyContent: 'center', color: '#2b1c03',
          background: pressed
            ? `linear-gradient(180deg, ${theme.palette.success.light}, ${theme.palette.success.main})`
            : 'linear-gradient(180deg, #ffe39a 0%, #e8b54a 55%, #c48a22 100%)',
          border: '1px solid rgba(255, 236, 170, .7)',
          transition: 'transform .12s ease-out, filter .2s, background .3s',
          animation: pressed ? `${stamp} .45s ease-out` : `${breathe} 2.2s ease-in-out infinite`,
          '&:hover': { filter: 'brightness(1.08)', transform: 'translateY(-1px)' },
          '&:active': { transform: 'translateY(1px) scale(.97)' },
          '&.Mui-disabled': { color: '#0f2a10' },
          ...noMotion,
        })}
      >
        {/* A light that sweeps across now and then, to say "press me" */}
        {!pressed && (
          <Box aria-hidden sx={{
            position: 'absolute', inset: 0, width: '40%',
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent)',
            animation: `${sweep} 3s ease-in-out infinite`, ...noMotion,
          }} />
        )}
        <Box component="span" sx={{ position: 'relative', display: 'flex', animation: pressed ? `${wobble} .6s ease-out` : 'none', ...noMotion }}>
          {pressed ? <CheckIcon sx={{ fontSize: 26 }} /> : <TrophyIcon sx={{ fontSize: 26 }} />}
          {pressed && <Burst size={3} />}
        </Box>
        <Box sx={{ position: 'relative', textAlign: 'left' }}>
          <Typography sx={{ fontWeight: 800, fontSize: 17, letterSpacing: 0.5, lineHeight: 1.2 }}>
            {pressed ? 'Goal complete!' : 'Complete goal'}
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.8 }}>
            {pressed ? 'Adding it to your trophies…' : 'Everything\'s done. Claim it and move it to Completed.'}
          </Typography>
        </Box>
      </ButtonBase>
    </Box>
  );
}
