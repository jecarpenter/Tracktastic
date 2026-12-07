import { useEffect, useState } from 'react';
import { Box } from '@mui/material';

// The backdrop behind the whole app. Drop a screenshot at public/background.jpg and it is used,
// darkened so the panels stay readable; without one, a misty gold-and-teal glow stands in.
const IMAGE = `${import.meta.env.BASE_URL}background.jpg`;

export default function Scenery() {
  const [image, setImage] = useState(false);
  useEffect(() => {
    const img = new Image();
    img.onload = () => setImage(true);
    img.src = IMAGE;
  }, []);

  return (
    <Box aria-hidden sx={theme => ({
      position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none',
      backgroundColor: '#f1ece1',
      backgroundImage: [
        'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(200,148,58,.22), transparent 70%)',
        'radial-gradient(ellipse 50% 60% at 0% 60%, rgba(64,140,140,.12), transparent 70%)',
        'radial-gradient(ellipse 50% 60% at 100% 80%, rgba(150,110,170,.10), transparent 70%)',
      ].join(','),
      ...theme.applyStyles('dark', {
        backgroundColor: '#0b0d12',
        backgroundImage: [
          'radial-gradient(ellipse 90% 55% at 50% -12%, rgba(224,179,84,.34), transparent 70%)',
          'radial-gradient(ellipse 60% 70% at 0% 65%, rgba(46,150,160,.24), transparent 70%)',
          'radial-gradient(ellipse 60% 70% at 100% 90%, rgba(130,80,190,.24), transparent 70%)',
        ].join(','),
      }),
    })}>
      {image && (
        <>
          <Box sx={{
            position: 'absolute', inset: 0,
            backgroundImage: `url(${IMAGE})`, backgroundSize: 'cover', backgroundPosition: 'center',
            animation: 'sceneryIn 1.2s ease-out both',
            '@keyframes sceneryIn': { from: { opacity: 0, transform: 'scale(1.04)' }, to: { opacity: 1, transform: 'none' } },
          }} />
          {/* Fades the picture into the page colour so text on top stays readable */}
          <Box sx={theme => ({
            position: 'absolute', inset: 0,
            background: 'linear-gradient(180deg, rgba(241,236,225,.55) 0%, rgba(241,236,225,.88) 45%, rgba(241,236,225,.96) 100%)',
            ...theme.applyStyles('dark', {
              background: [
                'radial-gradient(ellipse 120% 90% at 50% 0%, transparent 30%, rgba(11,13,18,.7) 100%)',
                'linear-gradient(180deg, rgba(11,13,18,.25) 0%, rgba(11,13,18,.7) 50%, rgba(11,13,18,.9) 100%)',
              ].join(','),
            }),
          })} />
        </>
      )}
    </Box>
  );
}
