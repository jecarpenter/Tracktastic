import type { ReactNode } from 'react';
import { Box, Stack, Tooltip, Typography } from '@mui/material';
import TrophyIcon from '@mui/icons-material/EmojiEventsOutlined';
import MasteryIcon from '@mui/icons-material/AutoAwesomeOutlined';
import type { AccountSnapshot } from '@/domain/model';
import { masteryTotal } from '@/domain/points';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';

/** Achievement points and mastery points for the header, next to the account name. */
export default function AccountStats({ account, apiKey }: { account: AccountSnapshot | null; apiKey: string }) {
  const services = useServices();
  const key = apiKey.trim();
  const { data: score } = useLoad(account && key ? () => services.loadAchievementScore(key) : null, [account?.syncedAt?.getTime(), key]);
  if (!account) return null;
  const mastery = account.masteryPoints;
  const regions = mastery ? Object.values(mastery).filter(r => r.earned > 0) : [];

  return (
    <Stack direction="row" sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 2, mr: 1 }}>
      {score != null && (
        <Tooltip title="Achievement points, added up from your achievements. It can differ from the game by a few points.">
          <Stat icon={<TrophyIcon fontSize="small" />} value={score.toLocaleString()} label="AP" />
        </Tooltip>
      )}
      {mastery && (
        <Tooltip title={
          <Box>
            <div><b>Mastery points spent</b></div>
            {regions.map(r => <div key={r.region}>{r.region}: {r.spent}{r.earned > r.spent ? ` (${r.earned - r.spent} unspent)` : ''}</div>)}
          </Box>
        }>
          <Stat icon={<MasteryIcon fontSize="small" />} value={masteryTotal(mastery).toLocaleString()} label="mastery" />
        </Tooltip>
      )}
    </Stack>
  );
}

function Stat({ icon, value, label, ...rest }: { icon: ReactNode; value: string; label: string }) {
  return (
    <Stack direction="row" {...rest} sx={{ alignItems: 'center', gap: 0.5, color: 'primary.main', cursor: 'default' }} tabIndex={0}>
      {icon}
      <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'text.primary' }}>{value}</Typography>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
    </Stack>
  );
}
