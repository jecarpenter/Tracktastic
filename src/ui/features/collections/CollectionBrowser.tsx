import { useMemo, useState } from 'react';
import {
  Avatar, Box, Button, ButtonBase, InputAdornment, MenuItem, Paper, Skeleton, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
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
import { fromSources, skinKind, SOURCE_KINDS, type SkinKind, type SourceKind } from '@/domain/sources';
import { unitPrice, type Price } from '@/domain/cost';
import { coins } from '@/domain/inventory';
import { wardrobeIcon, type WardrobeEntry } from '@/application/catalogs';
import { wardrobeCollection } from '@/content/wardrobe';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import type { SetManual } from '../../types';
import EntryDialog from './EntryDialog';

const PAGE = 120;
const SOURCE_LABEL: Record<SourceKind, [string, string]> = {
  vendor: ['Vendors', 'Sold by a vendor outside festivals, for any currency'],
  festival: ['Festivals', 'From a festival vendor or achievement'],
  craft: ['Crafting', 'Made at a crafting station or the Mystic Forge'],
  achievement: ['Achievements', 'Rewarded by an achievement'],
};
const SKIN_KINDS: [SkinKind, string][] = [
  ['all', 'All skins'], ['light', 'Light armor'], ['medium', 'Medium armor'], ['heavy', 'Heavy armor'],
  ['town', 'Town clothes'], ['weapon', 'Weapons'], ['back', 'Back items'],
];
type Show = 'missing' | 'all' | 'have' | 'wish';

/** The cheapest price, now, of any item that unlocks the entry; Infinity when none can be bought. */
export const bestPrice = (items: number[] | undefined, prices: Record<number, Price> | null, mode: 'instant' | 'order' = 'instant') =>
  Math.min(...(items || []).map(id => unitPrice(prices?.[id], mode) || Infinity));

/** The entry's picture: its icon, a dye's colour, or a stand-in for collections without icons. */
export function EntryIcon({ type, entry, size }: { type: WardrobeType; entry: WardrobeEntry; size: number }) {
  if (entry.color) return <Box sx={{ width: size, height: size, flex: 'none', borderRadius: 1.5, bgcolor: entry.color, border: 1, borderColor: 'divider' }} />;
  if (entry.icon) return <Avatar src={wardrobeIcon(entry)} alt="" variant="rounded" sx={{ width: size, height: size, bgcolor: 'transparent' }} />;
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
  const { catalogs, loadPrices, loadCollectionSources } = useServices();
  const collection = wardrobeCollection(type);
  const { data: catalog, error } = useLoad(() => catalogs.wardrobeCatalog(type), [type]);
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<Show>('missing');
  const [sort, setSort] = useState<'name' | 'price'>('name');
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<number | null>(null);
  const [from, setFrom] = useState<SourceKind[]>([]);
  const [kind, setKind] = useState<SkinKind>('all');
  // Skins and minis say where each one comes from, so they can be filtered by source
  const hasSources = type === 'skins' || type === 'minis';
  const { data: sources } = useLoad(hasSources ? () => loadCollectionSources() : null, [hasSources]);
  const sourceMap = sources && (type === 'skins' ? sources.skins : type === 'minis' ? sources.minis : null);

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
      if (type === 'skins' && kind !== 'all' && skinKind(e.tag) !== kind) return false;
      if (sourceMap && !fromSources(sourceMap[e.id], from)) return false;
      const got = !!wardrobeState(ctx, type, e.id);
      return show === 'all' || (show === 'have' ? got : show === 'missing' ? !got : !!ctx.manual[wishKey(type, e.id)]);
    });
    if (sort === 'price') {
      const p = (e: WardrobeEntry) => bestPrice(e.items, prices);
      list.sort((a, b) => (p(a) === p(b) ? 0 : p(a) - p(b)));
    }
    return list;
  }, [catalog, query, show, sort, prices, ctx, type, kind, sourceMap, from]);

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

      {hasSources && (
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1, mb: 1.5, alignItems: { sm: 'center' }, flexWrap: 'wrap' }}>
          {type === 'skins' && (
            <TextField select size="small" value={kind} aria-label="Kind of skin" sx={{ minWidth: 170 }}
              onChange={e => { setKind(e.target.value as SkinKind); reset(); }}>
              {SKIN_KINDS.map(([k, label]) => <MenuItem key={k} value={k}>{label}</MenuItem>)}
            </TextField>
          )}
          {hasSources && (
            <>
              <Typography variant="body2" color="text.secondary" sx={{ ml: { sm: type === 'skins' ? 1 : 0 } }}>Comes from</Typography>
              <ToggleButtonGroup size="small" value={from} aria-label="Comes from" disabled={!sourceMap}
                onChange={(_, v: SourceKind[]) => { setFrom(v); reset(); }} sx={{ flexWrap: 'wrap' }}>
                {SOURCE_KINDS.map(k => <ToggleButton key={k} value={k} title={SOURCE_LABEL[k][1]}>{SOURCE_LABEL[k][0]}</ToggleButton>)}
              </ToggleButtonGroup>
              {from.length > 0 && <Button size="small" onClick={() => { setFrom([]); reset(); }}>Any source</Button>}
            </>
          )}
        </Stack>
      )}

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
