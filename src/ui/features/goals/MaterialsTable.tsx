import { Fragment } from 'react';
import { Link, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import type { Goal, Material, ProgressContext } from '@/domain/model';
import { materialHave } from '@/domain/progress';
import { wikiUrl } from '@/domain/text';

const fmt = (n: number) => n.toLocaleString();

/** One row per material across the given goals, with a need column per goal and a total. */
interface Row { name: string; kind: Material[1]; id: number; needs: Record<string, number> }

export default function MaterialsTable({ goals, ctx }: { goals: Goal[]; ctx: ProgressContext }) {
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

  return (
    <TableContainer component={Paper}>
      <Table size="small" sx={{ '& td, & th': { whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } }}>
        <TableHead>
          <TableRow>
            <TableCell>Material</TableCell>
            {multi && goals.map(g => <TableCell key={g.id} align="right">{g.name}</TableCell>)}
            <TableCell align="right">{multi ? 'Total' : 'Need'}</TableCell>
            <TableCell align="right">Have</TableCell>
            <TableCell align="right">Still need</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {sorted.map((r, i) => {
            const group = groupOf(r);
            const need = Object.values(r.needs).reduce((a, b) => a + b, 0);
            const have = materialHave(ctx, r.kind, r.id);
            return (
              <Fragment key={`${r.kind}:${r.id}`}>
                {multi && (i === 0 || groupOf(sorted[i - 1]) !== group) && (
                  <TableRow>
                    <TableCell colSpan={goals.length + 4} sx={{ bgcolor: 'action.hover', fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>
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
                </TableRow>
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
