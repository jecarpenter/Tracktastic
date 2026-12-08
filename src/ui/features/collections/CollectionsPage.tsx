import { useEffect, useRef } from 'react';
import { Alert, Box, Button, ButtonBase, Paper, Stack, Typography } from '@mui/material';
import type { Goal, ProgressContext, WardrobeType } from '@/domain/model';
import { WARDROBE, WARDROBE_GOALS } from '@/content/wardrobe';
import { useServices } from '../../services';
import { useStoredState } from '../../hooks/useStoredState';
import { Progress, SectionTitle } from '../../shared/common';
import type { SetManual } from '../../types';
import CollectionBrowser from './CollectionBrowser';

interface Props {
  ctx: ProgressContext;
  /** Every goal the player has, paused ones included. */
  goals: Goal[];
  setManualValue: SetManual;
  /** Tracks the collection's goal (or resumes it) and opens it. */
  onTrack: (goalId: string) => void;
  onConnect: () => void;
}

const goalFor = (type: WardrobeType) => WARDROBE_GOALS.find(g => g.wardrobe === type)!;

/** How complete each account-wide collection is; picking one shows everything in it and how to get it. */
export default function CollectionsPage({ ctx, goals, setManualValue, onTrack, onConnect }: Props) {
  const { catalogs } = useServices();
  const [picked, setPicked] = useStoredState<WardrobeType | null>('collectionOpen', null);
  const selected = WARDROBE.some(w => w.type === picked) ? picked : null;
  const browserRef = useRef<HTMLDivElement>(null);
  // Load every collection's list so the totals fill in (each is cached for a week)
  useEffect(() => { WARDROBE.forEach(w => { catalogs.wardrobeCatalog(w.type).catch(() => {}); }); }, [catalogs]);

  const pick = (type: WardrobeType) => {
    setPicked(type === selected ? null : type);
    if (type !== selected) setTimeout(() => browserRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const unlocks = ctx.account?.wardrobe;
  const rows = WARDROBE.map(w => {
    const total = ctx.wardrobeTotals?.[w.type] || 0;
    const set = unlocks?.[w.type];
    const goal = goals.find(g => g.wardrobe === w.type);
    return { w, total, have: set ? Math.min(set.size, total || set.size) : null, goal };
  });
  const known = rows.filter(r => r.have != null && r.total);
  const have = known.reduce((n, r) => n + r.have!, 0), total = known.reduce((n, r) => n + r.total, 0);
  const current = rows.find(r => r.w.type === selected);

  return (
    <Box>
      <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>Collections</Typography>
      <Typography color="text.secondary">
        {unlocks && total ? `${have.toLocaleString()} of ${total.toLocaleString()} unlocks across your account.` : 'Everything you can unlock across your account.'}
        {' '}Pick a collection to see everything in it and how to get each one.
      </Typography>
      {!unlocks && (
        <Alert severity="info" sx={{ mt: 2 }} action={<Button color="inherit" onClick={onConnect}>Connect</Button>}>
          Connect an API key with the <b>unlocks</b> permission to see what you've collected.
        </Alert>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: '1fr 1fr 1fr' }, gap: 1.5, mt: 2 }}>
        {rows.map(({ w, total, have }) => {
          const pct = have != null && total ? Math.round((100 * have) / total) : null;
          const active = w.type === selected;
          return (
            <Paper key={w.type} sx={{ overflow: 'hidden', outline: active ? 2 : 0, outlineColor: 'primary.main' }}>
              <ButtonBase onClick={() => pick(w.type)} aria-pressed={active}
                sx={{ width: '100%', p: 2, display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1, textAlign: 'left' }}>
                <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
                  <Typography sx={{ fontWeight: 700 }}>{w.label}</Typography>
                  <Typography variant="body2" color={pct === 100 ? 'success.main' : 'text.secondary'} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {have != null ? `${have.toLocaleString()} / ` : ''}{total ? total.toLocaleString() : '…'}
                  </Typography>
                </Stack>
                <Progress value={have || 0} max={total || 1} />
                <Typography variant="caption" color="text.secondary">
                  {pct != null ? `${pct}% · ${(total - have!).toLocaleString()} to go` : 'Browse the collection'}
                </Typography>
              </ButtonBase>
            </Paper>
          );
        })}
      </Box>

      <Box ref={browserRef} sx={{ scrollMarginTop: 80 }}>
        {current && (
          <>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mt: 1 }}>
              <Box sx={{ flex: 1 }}><SectionTitle>{current.w.label}</SectionTitle></Box>
              <Button size="small" variant="outlined" sx={{ mt: 1.5 }} onClick={() => onTrack(goalFor(current.w.type).id)}>
                {!current.goal ? 'Track as a goal' : current.goal.paused ? 'Resume goal' : 'Open goal'}
              </Button>
            </Stack>
            <CollectionBrowser key={current.w.type} type={current.w.type} ctx={ctx} setManualValue={setManualValue} />
          </>
        )}
      </Box>
    </Box>
  );
}
