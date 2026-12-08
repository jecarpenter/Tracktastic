import { useMemo, useState } from 'react';
import {
  Avatar, Box, Button, ButtonBase, InputAdornment, Paper, Skeleton, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
  alpha,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import CheckIcon from '@mui/icons-material/CheckCircle';
import StarIcon from '@mui/icons-material/Star';
import TitleIcon from '@mui/icons-material/MilitaryTechOutlined';
import BotIcon from '@mui/icons-material/SmartToyOutlined';
import CollectionsIcon from '@mui/icons-material/CollectionsBookmarkOutlined';
import type { ProgressContext, WardrobeType } from '@/domain/model';
import { wardrobeState, wishKey } from '@/domain/wardrobe';
import { unitPrice, type Price } from '@/domain/cost';
import { coins } from '@/domain/inventory';
import type { WardrobeEntry } from '@/application/catalogs';
import { wardrobeCollection } from '@/content/wardrobe';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import type { SetManual } from '../../types';
import EntryDialog from './EntryDialog';

const PAGE = 120;
type Show = 'missing' | 'all' | 'have' | 'wish';

/** The cheapest price, now, of any item that unlocks the entry; Infinity when none can be bought. */
export const bestPrice = (items: number[] | undefined, prices: Record<number, Price> | null, mode: 'instant' | 'order' = 'instant') =>
  Math.min(...(items || []).map(id => unitPrice(prices?.[id], mode) || Infinity));

/** The entry's picture: its icon, a dye's colour, or a stand-in for collections without icons. */
export function EntryIcon({ type, entry, size }: { type: WardrobeType; entry: WardrobeEntry; size: number }) {
  if (entry.color) return <Box sx={{ width: size, height: size, flex: 'none', borderRadius: 1.5, bgcolor: entry.color, border: 1, borderColor: 'divider' }} />;
  if (entry.icon) return <Avatar src={entry.icon} alt="" variant="rounded" sx={{ width: size, height: size, bgcolor: 'transparent' }} />;
  const Icon = type === 'titles' ? TitleIcon : type === 'jadebots' ? BotIcon : CollectionsIcon;
  return (
    <Box sx={{ width: size, height: size, flex: 'none', borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'primary.main' }}>
      <Icon sx={{ fontSize: size * 0.6 }} />
    </Box>
  );
}

interface Props { type: WardrobeType; ctx: ProgressContext; setManualValue: SetManual }

/** One collection as a grid of tiles; a tile opens how to get that entry. */
export default function CollectionBrowser({ type, ctx, setManualValue }: Props) {
  const { catalogs, loadPrices } = useServices();
  const collection = wardrobeCollection(type);
  const { data: catalog, error } = useLoad(() => catalogs.wardrobeCatalog(type), [type]);
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<Show>('missing');
  const [sort, setSort] = useState<'name' | 'price'>('name');
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<number | null>(null);

  const have = (id: number) => !!wardrobeState(ctx, type, id);
  const missingItems = useMemo(
    () => (catalog || []).filter(e => e.items && !wardrobeState(ctx, type, e.id)).flatMap(e => e.items!),
    [catalog, ctx, type],
  );
  const { data: prices } = useLoad(missingItems.length ? () => loadPrices(missingItems) : null, [type, missingItems.length]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (catalog || []).filter(e => {
      if (q && !e.name.toLowerCase().includes(q) && !e.tag?.toLowerCase().includes(q)) return false;
      const got = !!wardrobeState(ctx, type, e.id);
      return show === 'all' || (show === 'have' ? got : show === 'missing' ? !got : !!ctx.manual[wishKey(type, e.id)]);
    });
    if (sort === 'price') {
      const p = (e: WardrobeEntry) => bestPrice(e.items, prices);
      list.sort((a, b) => (p(a) === p(b) ? 0 : p(a) - p(b)));
    }
    return list;
  }, [catalog, query, show, sort, prices, ctx, type]);

  const open = catalog?.find(e => e.id === openId) || null;
  const reset = () => setLimit(PAGE);

  return (
    <Box>
      <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 1.5, mb: 1.5 }}>
        <TextField
          size="small" placeholder={`Search ${collection.label.toLowerCase()}`} value={query} sx={{ flex: 1 }}
          onChange={e => { setQuery(e.target.value); reset(); }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
        />
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          <ToggleButtonGroup size="small" exclusive value={show} onChange={(_, v: Show | null) => { if (v) { setShow(v); reset(); } }}>
            <ToggleButton value="missing">Missing</ToggleButton>
            <ToggleButton value="have">Unlocked</ToggleButton>
            <ToggleButton value="wish">Wishlist</ToggleButton>
            <ToggleButton value="all">All</ToggleButton>
          </ToggleButtonGroup>
          <ToggleButtonGroup size="small" exclusive value={sort} aria-label="Sort" onChange={(_, v: 'name' | 'price' | null) => { if (v) { setSort(v); reset(); } }}>
            <ToggleButton value="name">A–Z</ToggleButton>
            <ToggleButton value="price" disabled={!prices}>Cheapest</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </Stack>

      {error ? (
        <Typography color="error">Couldn't load the {collection.label.toLowerCase()}: {error}</Typography>
      ) : !catalog ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))', gap: 1 }}>
          {Array.from({ length: 12 }, (_, i) => <Skeleton key={i} variant="rounded" height={132} />)}
        </Box>
      ) : rows.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
          {show === 'missing' && !query ? `You have every one of these. Nice!` : show === 'wish' && !query ? 'Nothing on your wishlist yet. Open an entry and star it.' : 'Nothing matches.'}
        </Typography>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))', gap: 1 }}>
          {rows.slice(0, limit).map(e => {
            const got = have(e.id);
            const price = bestPrice(e.items, prices);
            const starred = !!ctx.manual[wishKey(type, e.id)];
            return (
              // Unlocked entries get a green card, so a page can be read at a glance
              <Paper key={e.id} variant="outlined" sx={theme => ({
                position: 'relative', overflow: 'hidden',
                // Doubled up to outrank the theme's own (dark mode) card colours
                ...(got && {
                  '&&': {
                    borderColor: theme.palette.success.main,
                    backgroundImage: `linear-gradient(${alpha(theme.palette.success.main, 0.42)}, ${alpha(theme.palette.success.main, 0.26)})`,
                  },
                }),
              })}>
                <ButtonBase onClick={() => setOpenId(e.id)} title={got ? `${e.name} (unlocked)` : e.name}
                  sx={{ width: '100%', height: '100%', p: 1.25, display: 'flex', flexDirection: 'column', gap: 0.75, alignItems: 'center', justifyContent: 'flex-start' }}>
                  <EntryIcon type={type} entry={e} size={56} />
                  <Typography variant="body2" sx={{
                    textAlign: 'center', lineHeight: 1.25, fontSize: 12.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                  }}>
                    {e.name}
                  </Typography>
                  {got && (
                    <Typography variant="caption" sx={{ mt: 'auto', fontWeight: 700, color: 'success.light' }}>Unlocked</Typography>
                  )}
                  {!got && price < Infinity && (
                    <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums', mt: 'auto' }}>{coins(price)}</Typography>
                  )}
                </ButtonBase>
                {got && <CheckIcon color="success" sx={{ position: 'absolute', top: 6, right: 6, fontSize: 18 }} />}
                {starred && <StarIcon sx={{ position: 'absolute', top: 6, left: 6, fontSize: 18, color: 'warning.main' }} />}
              </Paper>
            );
          })}
        </Box>
      )}
      {rows.length > limit && (
        <Box sx={{ textAlign: 'center', mt: 1.5 }}>
          <Button onClick={() => setLimit(l => l + PAGE * 2)}>Show more ({rows.length - limit} left)</Button>
        </Box>
      )}

      {open && (
        <EntryDialog type={type} entry={open} ctx={ctx} prices={prices} setManualValue={setManualValue} onClose={() => setOpenId(null)} />
      )}
    </Box>
  );
}
