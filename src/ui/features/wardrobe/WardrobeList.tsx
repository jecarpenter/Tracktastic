import { useMemo, useState } from 'react';
import {
  Alert, Avatar, Box, Button, IconButton, InputAdornment, List, ListItem, Paper, Skeleton, Stack, TextField,
  ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import { ownKey, wardrobeState, wardrobeSummary, wishKey } from '@/domain/wardrobe';
import { wardrobeCollection } from '@/content/wardrobe';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { strikeSx, TickBox } from '../../shared/celebrate';
import { SourceChip, WikiButton } from '../../shared/common';
import type { GoalViewProps } from '../../types';

const PAGE = 60;

/** A wardrobe collection: search it, star a wishlist, see what the account has unlocked. */
export default function WardrobeList({ goal, ctx, setManualValue }: GoalViewProps) {
  const type = goal.wardrobe!;
  const label = wardrobeCollection(type).label.toLowerCase();
  const { catalogs } = useServices();
  const { data: catalog, error } = useLoad(() => catalogs.wardrobeCatalog(type), [type]);
  const [query, setQuery] = useState('');
  const [show, setShow] = useState('all');
  const [limit, setLimit] = useState(PAGE);

  const sum = wardrobeSummary(ctx, type);
  const unlocked = ctx.account?.wardrobe?.[type];
  const wished = (id: number) => !!ctx.manual[wishKey(type, id)];

  const rows = useMemo(() => {
    if (!catalog) return [];
    const wished = (id: number) => !!ctx.manual[wishKey(type, id)];
    const q = query.trim().toLowerCase();
    return catalog.filter(e => {
      if (q && !e.name.toLowerCase().includes(q) && !e.tag?.toLowerCase().includes(q)) return false;
      const have = !!wardrobeState(ctx, type, e.id);
      if (show === 'wish') return wished(e.id);
      if (show === 'missing') return !have;
      if (show === 'have') return have;
      return true;
    }).sort((a, b) => +wished(b.id) - +wished(a.id));
  }, [catalog, query, show, ctx, type]);

  if (error) return <Alert severity="error" sx={{ mt: 2 }}>Couldn't load the {label} list: {error}</Alert>;

  return (
    <Box sx={{ mt: 2 }}>
      <Typography color="text.secondary" sx={{ mb: 1.5 }}>
        {sum.wished
          ? `${sum.have} of ${sum.total} wishlist ${sum.total === 1 ? 'entry' : 'entries'} unlocked.`
          : catalog ? `${unlocked ? unlocked.size : sum.have} of ${catalog.length} ${label} unlocked.` : ' '}
        {!unlocked && ' Connect an API key with the unlocks permission to fill this in, or tick entries by hand.'}
      </Typography>

      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, mb: 1.5 }}>
        <TextField
          size="small" placeholder={`Search ${label}`} value={query} sx={{ flex: 1 }}
          onChange={e => { setQuery(e.target.value); setLimit(PAGE); }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
        />
        <ToggleButtonGroup size="small" exclusive value={show} onChange={(_, v: string | null) => { if (v) { setShow(v); setLimit(PAGE); } }}>
          <ToggleButton value="all">All</ToggleButton>
          <ToggleButton value="wish">Wishlist</ToggleButton>
          <ToggleButton value="missing">Missing</ToggleButton>
          <ToggleButton value="have">Unlocked</ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      {!catalog ? (
        [0, 1, 2, 3].map(i => <Skeleton key={i} variant="rounded" height={52} sx={{ mb: 1 }} />)
      ) : rows.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
          {show === 'wish' ? 'Nothing starred yet. Star entries on the All tab to build a wishlist.' : 'Nothing matches.'}
        </Typography>
      ) : (
        <Paper>
          <List disablePadding>
            {rows.slice(0, limit).map((e, i, list) => {
              const src = wardrobeState(ctx, type, e.id);
              const star = wished(e.id);
              return (
                <ListItem key={e.id} divider={i < list.length - 1} sx={{ gap: 1.25, py: 0.75 }}>
                  <TickBox
                    edge="start" size="small" color="success" checked={!!src} disabled={src === 'api'}
                    title={src === 'api' ? 'Unlocked on your account' : 'Tick if you have it'}
                    onChange={ev => setManualValue(ownKey(type, e.id), ev.target.checked)}
                  />
                  {e.color
                    ? <Box sx={{ width: 32, height: 32, flex: 'none', borderRadius: 1, bgcolor: e.color, border: 1, borderColor: 'divider' }} />
                    : <Avatar src={e.icon} alt="" variant="rounded" sx={{ width: 32, height: 32, bgcolor: 'transparent' }} />}
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap><Box component="span" sx={strikeSx(!!src)}>{e.name}</Box></Typography>
                    {(e.tag || e.hint) && (
                      <Typography variant="body2" color="text.secondary" noWrap title={e.hint}>
                        {[e.tag, e.hint].filter(Boolean).join(' · ')}
                      </Typography>
                    )}
                  </Box>
                  <SourceChip source={src} />
                  <IconButton
                    size="small" aria-label={star ? `Remove ${e.name} from wishlist` : `Add ${e.name} to wishlist`}
                    onClick={() => setManualValue(wishKey(type, e.id), star ? 0 : 1)}
                    sx={{ color: star ? 'warning.main' : 'text.disabled' }}
                  >
                    {star ? <StarIcon fontSize="small" /> : <StarBorderIcon fontSize="small" />}
                  </IconButton>
                  <Box sx={{ display: { xs: 'none', sm: 'block' } }}><WikiButton name={e.name} /></Box>
                </ListItem>
              );
            })}
          </List>
        </Paper>
      )}
      {rows.length > limit && (
        <Box sx={{ textAlign: 'center', mt: 1.5 }}>
          <Button onClick={() => setLimit(l => l + PAGE * 2)}>Show more ({rows.length - limit} left)</Button>
        </Box>
      )}
    </Box>
  );
}
