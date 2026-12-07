import { useState } from 'react';
import {
  Box, Button, Card, CardActionArea, CardActions, CardContent, Chip, DialogContent, InputAdornment, Stack, TextField, Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { Goal, TrackedEntry } from '@/domain/model';
import { plural } from '@/domain/goals';
import { FEATURED_GOALS } from '@/application/goals';

const FEATURED_KINDS = [...new Set(FEATURED_GOALS.map(g => g.kind || 'Other'))];
const PREVIEW = 3;

export default function FeaturedGoals({ goals, onAdd }: { goals: Goal[]; onAdd: (entry: TrackedEntry) => void }) {
  const trackedIds = new Set(goals.map(t => t.id));
  const [kindFilter, setKind] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(() => new Set<string>());
  const toggle = (k: string) => setExpanded(prev => {
    const next = new Set(prev);
    if (next.has(k)) next.delete(k); else next.add(k);
    return next;
  });
  const kindOf = (g: Goal) => g.kind || 'Other';
  const q = query.trim().toLowerCase();
  const shown = FEATURED_GOALS.filter(g => (!kindFilter || kindOf(g) === kindFilter)
    && (!q || g.name.toLowerCase().includes(q) || (g.subtitle || '').toLowerCase().includes(q)));
  const kinds = FEATURED_KINDS.filter(k => shown.some(g => kindOf(g) === k));

  return (
    <DialogContent>
      <Typography color="text.secondary">
        Ready-made goals built from the game's own collections, with unlock steps and materials where we have them.
      </Typography>
      <TextField
        size="small" fullWidth placeholder="Search, e.g. greatsword, Gen 2, raids" value={query} sx={{ mt: 2 }}
        onChange={e => setQuery(e.target.value)}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
      />
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
        <Chip label="All" color={kindFilter ? 'default' : 'primary'} variant={kindFilter ? 'outlined' : 'filled'} onClick={() => setKind(null)} />
        {FEATURED_KINDS.map(k => (
          <Chip key={k} label={`${k} (${FEATURED_GOALS.filter(g => kindOf(g) === k).length})`}
            color={kindFilter === k ? 'primary' : 'default'} variant={kindFilter === k ? 'filled' : 'outlined'}
            onClick={() => setKind(kindFilter === k ? null : k)} />
        ))}
      </Stack>
      {!shown.length && <Typography color="text.secondary" sx={{ mt: 3 }}>No featured goals match “{query}”.</Typography>}
      {kinds.map(kind => {
        const all = shown.filter(g => kindOf(g) === kind);
        // Each category starts at 3 cards plus a "show more" card, unless the player is searching or filtering
        const full = !!q || !!kindFilter || expanded.has(kind) || all.length <= PREVIEW + 1;
        const list = full ? all : all.slice(0, PREVIEW);
        return (
          <Box key={kind}>
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mt: 2.5, mb: 1 }}>
              <Typography variant="overline" component="h3" color="text.secondary" sx={{ fontWeight: 700 }}>
                {kind} ({all.length})
              </Typography>
              {expanded.has(kind) && !q && !kindFilter && <Button size="small" onClick={() => toggle(kind)}>Show less</Button>}
            </Stack>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              {list.map(g => <FeaturedCard key={g.id} goal={g} tracked={trackedIds.has(g.id)} onAdd={onAdd} />)}
              {!full && (
                <Card variant="outlined" sx={{ borderStyle: 'dashed', display: 'flex' }}>
                  <CardActionArea onClick={() => toggle(kind)} sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <ExpandMoreIcon color="primary" />
                    <Typography sx={{ fontWeight: 700 }} color="primary">Show {all.length - PREVIEW} more</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
                      {all.slice(PREVIEW, PREVIEW + 3).map(g => g.name).join(', ')}{all.length > PREVIEW + 3 ? '…' : ''}
                    </Typography>
                  </CardActionArea>
                </Card>
              )}
            </Box>
          </Box>
        );
      })}
    </DialogContent>
  );
}

function FeaturedCard({ goal: g, tracked, onAdd }: { goal: Goal; tracked: boolean; onAdd: (entry: TrackedEntry) => void }) {
  const unlocks = g.unlocks || [];
  const count = (kind: string) => unlocks.filter(u => u.kind === kind).length;
  const levels = unlocks.reduce((n, u) => n + (u.kind === 'mastery' ? u.levels : 0), 0);
  return (
    <Card sx={{ display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flex: 1 }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>{g.name}</Typography>
        <Typography variant="body2" color="text.secondary">{g.subtitle}</Typography>
        <Stack direction="row" sx={{ mt: 1.5, flexWrap: 'wrap', gap: 1 }}>
          {g.sections.length > 0 && <Chip size="small" label={plural(g.sections.flatMap(s => s.achievements).length, 'achievement')} />}
          {g.steps && <Chip size="small" label={`${g.steps.length} steps`} />}
          {g.kind === 'Masteries' && <Chip size="small" label={plural(unlocks.length, 'track')} />}
          {count('mastery') > 0 && <Chip size="small" label={plural(levels, 'mastery level')} />}
          {count('craft') > 0 && <Chip size="small" label={plural(count('craft'), 'discipline')} />}
          {count('item') > 0 && !g.build && <Chip size="small" label={plural(count('item'), 'gift')} />}
          {g.wardrobe && <Chip size="small" label="Wardrobe collection" />}
          {g.materials && <Chip size="small" label={`${g.materials.length} materials`} />}
        </Stack>
      </CardContent>
      <CardActions sx={{ px: 2, pb: 2 }}>
        <Button variant={tracked ? 'outlined' : 'contained'} disabled={tracked}
          onClick={() => onAdd({ id: g.id, type: 'featured' })}>
          {tracked ? 'In your goals' : 'Add to my goals'}
        </Button>
      </CardActions>
    </Card>
  );
}
