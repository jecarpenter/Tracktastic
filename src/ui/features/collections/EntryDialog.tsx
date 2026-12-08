import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, FormControlLabel, IconButton, Link, Skeleton, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import type { ProgressContext, WardrobeType } from '@/domain/model';
import { ownKey, wardrobeState, wishKey } from '@/domain/wardrobe';
import type { Price } from '@/domain/cost';
import { coins } from '@/domain/inventory';
import type { WardrobeEntry } from '@/application/catalogs';
import type { WikiBlock } from '@/application/ports';
import { wardrobeCollection } from '@/content/wardrobe';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { TickBox } from '../../shared/celebrate';
import { SectionTitle, WikiButton } from '../../shared/common';
import type { SetManual } from '../../types';
import { bestPrice, EntryIcon } from './CollectionBrowser';

interface Props {
  type: WardrobeType;
  entry: WardrobeEntry;
  ctx: ProgressContext;
  prices: Record<number, Price> | null;
  setManualValue: SetManual;
  onClose: () => void;
}

const wikiLink = (title: string) => `https://wiki.guildwars2.com/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

/** One collection entry: whether it's unlocked and how to get it, from the API and the wiki. */
export default function EntryDialog({ type, entry, ctx, prices, setManualValue, onClose }: Props) {
  const services = useServices();
  const source = wardrobeState(ctx, type, entry.id);
  const starred = !!ctx.manual[wishKey(type, entry.id)];
  // Wrapped so that 'still loading' (null) differs from 'no such page' ({ page: null })
  const { data: wikiResult, error: wikiError } = useLoad(() => services.wikiAcquisition(type, entry).then(page => ({ page })), [type, entry.id]);
  const wiki = wikiResult?.page;
  const wikiLoading = !wikiResult && !wikiError;
  const { data: achievements } = useLoad(entry.achievements ? () => services.sourceAchievements(entry) : null, [entry.id]);
  const now = bestPrice(entry.items, prices, 'instant');
  const order = bestPrice(entry.items, prices, 'order');
  const page = wiki?.title;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" scroll="paper">
      <Stack direction="row" sx={{ gap: 2, alignItems: 'center', p: 2.5, pb: 1.5 }}>
        <EntryIcon type={type} entry={entry} size={64} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 700, lineHeight: 1.25 }}>{entry.name}</Typography>
          <Typography variant="body2" color="text.secondary">
            {[wardrobeCollection(type).singular[0].toUpperCase() + wardrobeCollection(type).singular.slice(1), entry.tag].filter(Boolean).join(' · ')}
          </Typography>
          <Box sx={{ mt: 0.75 }}>
            {source === 'api' ? <Chip size="small" color="success" label="Unlocked on your account" />
              : source === 'manual' ? <Chip size="small" color="success" variant="outlined" label="Ticked as unlocked" />
                : <Chip size="small" variant="outlined" label="Not unlocked yet" />}
          </Box>
        </Box>
        <IconButton aria-label="Close" onClick={onClose} sx={{ alignSelf: 'flex-start' }}><CloseIcon /></IconButton>
      </Stack>

      <DialogContent dividers>
        <SectionTitle>How to get it</SectionTitle>
        {entry.hint && <Typography sx={{ mb: 1.5 }}>{entry.hint}</Typography>}

        {achievements?.map(a => (
          <Box key={a.id} sx={{ mb: 1.5 }}>
            <Typography sx={{ fontWeight: 600 }}>Achievement: {a.name}</Typography>
            {a.requirement && <Typography variant="body2" color="text.secondary">{a.requirement}</Typography>}
          </Box>
        ))}

        {!source && now < Infinity && (
          <Box sx={{ mb: 1.5, p: 1.5, borderRadius: 1, bgcolor: 'action.hover' }}>
            <Typography sx={{ fontWeight: 600 }}>On the Trading Post</Typography>
            <Typography variant="body2" color="text.secondary">
              {coins(now)} to buy now{order < Infinity && order !== now ? `, or about ${coins(order)} with a buy order` : ''}.
            </Typography>
          </Box>
        )}

        {wikiLoading && <Stack sx={{ gap: 1 }}>{[0, 1, 2].map(i => <Skeleton key={i} variant="rounded" height={28} />)}</Stack>}
        {wikiError && <Typography color="text.secondary">Couldn't reach the wiki: {wikiError}</Typography>}
        {wikiResult && !wiki && type !== 'titles' && (
          <Typography color="text.secondary">The wiki has no page under this name. Try searching it with the Wiki button.</Typography>
        )}
        {wiki && (wiki.blocks.length ? <WikiBlocks blocks={wiki.blocks} /> : (
          <Typography color="text.secondary">The wiki page doesn't say how to get it.</Typography>
        ))}
        {page && (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 2 }}>
            From the <Link href={wikiLink(page)} target="_blank" rel="noopener">{page}</Link> page of the Guild Wars 2 wiki.
          </Typography>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 2.5, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          <Button
            startIcon={starred ? <StarIcon sx={{ color: 'warning.main' }} /> : <StarBorderIcon />}
            onClick={() => setManualValue(wishKey(type, entry.id), starred ? 0 : 1)}
          >
            {starred ? 'On wishlist' : 'Add to wishlist'}
          </Button>
          {source !== 'api' && (
            <FormControlLabel
              control={<TickBox size="small" color="success" checked={source === 'manual'} onChange={ev => setManualValue(ownKey(type, entry.id), ev.target.checked)} />}
              label="I have it"
            />
          )}
        </Stack>
        <WikiButton name={page || entry.name} />
      </DialogActions>
    </Dialog>
  );
}

function WikiBlocks({ blocks }: { blocks: WikiBlock[] }) {
  return (
    <Stack sx={{ gap: 1 }}>
      {blocks.map((b, i) => {
        if (b.kind === 'heading') return <Typography key={i} variant="subtitle2" sx={{ fontWeight: 700, mt: i ? 1 : 0 }}>{b.text}</Typography>;
        if (b.kind === 'text') return <Typography key={i} variant="body2">{b.text}</Typography>;
        if (b.kind === 'item') return <Typography key={i} variant="body2" sx={{ pl: 1.5, position: 'relative', '&::before': { content: '"•"', position: 'absolute', left: 0 } }}>{b.text}</Typography>;
        return (
          <Box key={i} sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ '& td, & th': { px: 1, py: 0.5, fontSize: 13 } }}>
              {b.head.length > 0 && (
                <TableHead><TableRow>{b.head.map((h, j) => <TableCell key={j} sx={{ fontWeight: 700 }}>{h}</TableCell>)}</TableRow></TableHead>
              )}
              <TableBody>
                {b.rows.map((r, j) => (
                  <TableRow key={j} sx={r.inactive ? { opacity: 0.55 } : undefined} title={r.inactive ? 'Not available at the moment' : undefined}>
                    {r.cells.map((c, k) => <TableCell key={k}>{c}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        );
      })}
    </Stack>
  );
}
