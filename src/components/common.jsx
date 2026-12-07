import { Box, Button, Chip, LinearProgress, Typography } from '@mui/material';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { wikiUrl } from '../data';

export function WikiButton({ name }) {
  return (
    <Button
      component="a" href={wikiUrl(name)} target="_blank" rel="noopener"
      size="small" variant="outlined" endIcon={<OpenInNewIcon sx={{ fontSize: '14px !important' }} />}
      title={`Search the wiki for ${name}`}
      sx={{ flex: 'none', py: 0.25, minWidth: 0 }}
    >
      Wiki
    </Button>
  );
}

export function SourceChip({ source }) {
  if (!source) return null;
  return source === 'api'
    ? <Chip label="API" size="small" color="success" variant="outlined" sx={{ height: 20, fontSize: 11 }} />
    : <Chip label="manual" size="small" variant="outlined" sx={{ height: 20, fontSize: 11 }} />;
}

export function Progress({ value, max, height = 8 }) {
  const pct = max ? Math.min(100, (100 * value) / max) : 0;
  return (
    <LinearProgress
      variant="determinate" value={pct}
      color={value >= max && max ? 'success' : 'primary'}
      sx={{ height, borderRadius: 99 }}
    />
  );
}

export function SectionTitle({ children }) {
  return (
    <Typography variant="overline" component="h3" color="text.secondary" sx={{ display: 'block', mt: 3, mb: 1, fontWeight: 700 }}>
      {children}
    </Typography>
  );
}

export function OwnedChip() {
  return <Box component="span" sx={{ ml: 1, verticalAlign: 'middle' }}><Chip label="Owned" color="success" size="small" /></Box>;
}
