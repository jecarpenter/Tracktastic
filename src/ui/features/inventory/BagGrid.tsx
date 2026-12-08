import { Box, ButtonBase, Paper, Stack, Tooltip, Typography } from '@mui/material';
import type { Bag, Item } from '@/domain/model';
import type { InventoryRow } from '@/domain/inventory';
import { ItemIcon, ItemTooltip } from './ItemDetails';
import { VERDICT_META } from './verdicts';

const SLOT = 46;

interface Props {
  bags: Bag[];
  /** Show every bag's slots as one grid, in order, under `title`. */
  combined?: boolean;
  title?: string;
  rows: ReadonlyMap<number, InventoryRow>;
  items: Record<number, Item>;
  /** Slots this returns false for are dimmed, so a filter shows where its items sit. */
  lit: (row: InventoryRow) => boolean;
  onSelect: (row: InventoryRow) => void;
}

/** A character's bags (or the bank) laid out slot by slot like the game's inventory, with advice on hover. */
export default function BagGrid({ bags, combined, title = 'All bags', rows, items, lit, onSelect }: Props) {
  const shown: Bag[] = combined && bags.length > 1 ? [{ label: title, slots: bags.flatMap(b => b.slots) }] : bags;
  return (
    <Paper sx={{ p: { xs: 1.5, sm: 2 }, bgcolor: 'rgba(10, 11, 15, .55)' }}>
      <Stack sx={{ gap: 2 }}>
        {shown.map((bag, b) => {
          const used = bag.slots.filter(Boolean).length;
          const bagItem = bag.itemId ? items[bag.itemId] : undefined;
          return (
            <Box key={b}>
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 0.75 }}>
                {bagItem && <ItemIcon item={bagItem} size={22} />}
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{bagItem?.name || bag.label}</Typography>
                <Typography variant="caption" color="text.secondary">{used}/{bag.slots.length}</Typography>
              </Stack>
              <Box role="grid" aria-label={bagItem?.name || bag.label}
                sx={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, ${SLOT}px)`, gap: 0.5 }}>
                {bag.slots.map((slot, i) => {
                  const row = slot ? rows.get(slot.id) : undefined;
                  if (!slot || !row) return <EmptySlot key={i} unknown={!!slot} />;
                  return <ItemSlot key={i} row={row} count={slot.count} dim={!lit(row)} onClick={() => onSelect(row)} />;
                })}
              </Box>
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );
}

const slotSx = {
  width: SLOT, height: SLOT, borderRadius: 0.5, border: 1, borderColor: 'rgba(255, 255, 255, .08)',
  bgcolor: 'rgba(0, 0, 0, .35)', boxShadow: 'inset 0 0 6px rgba(0, 0, 0, .6)',
};

function EmptySlot({ unknown }: { unknown: boolean }) {
  return <Box role="gridcell" aria-label={unknown ? 'Unknown item' : 'Empty slot'} sx={slotSx} />;
}

function ItemSlot({ row, count, dim, onClick }: { row: InventoryRow; count: number; dim: boolean; onClick: () => void }) {
  const meta = VERDICT_META[row.verdict];
  const strip = meta.color === 'default' ? 'grey.600' : `${meta.color}.main`;
  return (
    <Tooltip title={<ItemTooltip row={row} />} placement="right-start" enterDelay={120} disableInteractive
      slotProps={{ tooltip: { sx: { maxWidth: 360, p: 1.5, bgcolor: 'background.paper', color: 'text.primary', border: 1, borderColor: 'divider', boxShadow: 6 } } }}>
      <ButtonBase role="gridcell" aria-label={`${row.item.name}${count > 1 ? ` ×${count}` : ''}: ${meta.label}`} onClick={onClick}
        sx={{
          ...slotSx, p: '2px', position: 'relative', overflow: 'hidden',
          transition: 'opacity .2s, filter .2s, transform .1s',
          opacity: dim ? 0.22 : 1, filter: dim ? 'grayscale(1)' : 'none',
          '&:hover, &.Mui-focusVisible': { borderColor: 'primary.main', transform: 'scale(1.06)', zIndex: 1 },
        }}>
        <ItemIcon item={row.item} count={count} size={40} />
        {/* The advice as a coloured strip, so a whole bag can be read at a glance */}
        <Box sx={{ position: 'absolute', left: 2, right: 2, bottom: 2, height: 4, borderRadius: 1, bgcolor: strip }} />
      </ButtonBase>
    </Tooltip>
  );
}
