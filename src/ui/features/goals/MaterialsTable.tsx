import { Fragment } from 'react';
import {
  Box, Link, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableFooter, TableHead, TableRow,
  ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import type { Goal, Material, ProgressContext } from '@/domain/model';
import { costToFinish, type PriceMode } from '@/domain/cost';
import { coins } from '@/domain/inventory';
import { materialHave } from '@/domain/progress';
import { wikiUrl } from '@/domain/text';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { useStoredState } from '../../hooks/useStoredState';

const fmt = (n: number) => n.toLocaleString();

/** One row per material across the given goals, with a need column per goal and a total. */
interface Row { name: string; kind: Material[1]; id: number; needs: Record<string, number> }

export default function MaterialsTable({ goals, ctx }: { goals: Goal[]; ctx: ProgressContext }) {
  const { loadPrices } = useServices();
  const [mode, setMode] = useStoredState<PriceMode>('priceMode', 'instant');

  const rows = new Map<string, Row>();
  goals.forEach(g => (g.materials || []).forEach(([name, kind, id, need]) => {
    const key = `${kind}:${id}`;
    if (!rows.has(key)) rows.set(key, { name, kind, id, needs: {} });
    rows.get(key)!.needs[g.id] = need;
  }));
  // Materials more than one goal needs come first, then each goal's own
  const groupOf = (r: Row) => {
    const users = goals.filter(g => r.needs[g.id]);
    return users.length > 1 ? 'Shared' : users[0].name;
  };
  const order = ['Shared', ...goals.map(g => g.name)];
  const sorted = [...rows.values()].sort((a, b) => order.indexOf(groupOf(a)) - order.indexOf(groupOf(b)));
  const multi = goals.length > 1;

  const needOf = (r: Row) => Object.values(r.needs).reduce((a, b) => a + b, 0);
  const itemIds = sorted.filter(r => r.kind === 'item').map(r => r.id);
  const { data: prices, error } = useLoad(itemIds.length ? () => loadPrices(itemIds) : null, [itemIds.join(',')]);
  // Without an account there's nothing to subtract, so the cost is for everything
  const connected = sorted.some(r => materialHave(ctx, r.kind, r.id) != null);
  const cost = prices && costToFinish(sorted.map(r => ({
    kind: r.kind, id: r.id, missing: needOf(r) - (materialHave(ctx, r.kind, r.id) ?? 0),
  })), prices, mode);
  const unpricedNames = cost ? sorted.filter(r => cost.unpriced.includes(`${r.kind}:${r.id}`)).map(r => r.name) : [];

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: 1, mb: 1.5 }}>
        <Typography color="text.secondary">
          {error ? `Couldn't load Trading Post prices: ${error}`
            : !cost ? 'Checking Trading Post prices…'
              : cost.total === 0 && !unpricedNames.length ? 'You have everything listed here.'
                : <>About <Box component="b" sx={{ color: 'text.primary' }}>{coins(cost.total)}</Box> on the Trading Post to buy {connected ? "what's left" : 'all of it'}
                  {unpricedNames.length > 0 && (
                    <Tooltip title={unpricedNames.join(', ')}>
                      <Box component="span" sx={{ textDecoration: 'underline dotted', cursor: 'help' }}>, plus {unpricedNames.length} that can't be bought there</Box>
                    </Tooltip>
                  )}.</>}
        </Typography>
        <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, v: PriceMode | null) => v && setMode(v)} aria-label="Price"
          sx={{ flex: 'none', '& .MuiToggleButton-root': { whiteSpace: 'nowrap' } }}>
          <ToggleButton value="instant" title="Pay the lowest listing and get it now">Buy now</ToggleButton>
          <ToggleButton value="order" title="Place buy orders at the highest current order and wait">Buy orders</ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      <TableContainer component={Paper}>
        <Table size="small" sx={{ '& td, & th': { whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } }}>
          <TableHead>
            <TableRow>
              <TableCell>Material</TableCell>
              {multi && goals.map(g => <TableCell key={g.id} align="right">{g.name}</TableCell>)}
              <TableCell align="right">{multi ? 'Total' : 'Need'}</TableCell>
              <TableCell align="right">Have</TableCell>
              <TableCell align="right">Still need</TableCell>
              <TableCell align="right">Cost</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {sorted.map((r, i) => {
              const group = groupOf(r);
              const need = needOf(r);
              const have = materialHave(ctx, r.kind, r.id);
              const key = `${r.kind}:${r.id}`;
              const lineCost = cost?.lines[key];
              return (
                <Fragment key={key}>
                  {multi && (i === 0 || groupOf(sorted[i - 1]) !== group) && (
                    <TableRow>
                      <TableCell colSpan={goals.length + 5} sx={{ bgcolor: 'action.hover', fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        {group}
                      </TableCell>
                    </TableRow>
                  )}
                  <TableRow hover>
                    <TableCell><Link href={wikiUrl(r.name)} target="_blank" rel="noopener">{r.name}</Link></TableCell>
                    {multi && goals.map(g => <TableCell key={g.id} align="right">{r.needs[g.id] ? fmt(r.needs[g.id]) : '–'}</TableCell>)}
                    <TableCell align="right">{fmt(need)}</TableCell>
                    <TableCell align="right" sx={{ color: have == null ? 'text.disabled' : null }}>{have == null ? '–' : fmt(have)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, color: have == null ? 'text.disabled' : have >= need ? 'success.main' : 'warning.main' }}>
                      {have == null ? '–' : have >= need ? <CheckIcon fontSize="small" sx={{ verticalAlign: 'middle' }} /> : fmt(need - have)}
                    </TableCell>
                    <TableCell align="right" sx={{ color: 'text.secondary' }}>
                      {lineCost ? coins(lineCost)
                        : cost?.unpriced.includes(key) ? <Tooltip title="Can't be bought on the Trading Post"><span>n/a</span></Tooltip>
                          : '–'}
                    </TableCell>
                  </TableRow>
                </Fragment>
              );
            })}
          </TableBody>
          {cost && cost.total > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={(multi ? goals.length : 0) + 4} sx={{ fontWeight: 700, color: 'text.primary', fontSize: 14 }}>
                  Total to buy
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 14 }}>{coins(cost.total)}</TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </TableContainer>
    </Box>
  );
}
