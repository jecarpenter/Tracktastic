import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Avatar, Box, Chip, List, ListItem, Stack, Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { Goal, MasteryUnlock, ProgressContext } from '@/domain/model';
import { masteryState } from '@/domain/progress';
import type { MasteryDetails } from '@/application/catalogs';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { Burst, Shine, strikeSx, TickBox, useCelebrate } from '../../shared/celebrate';
import { Progress, SourceChip, WikiButton } from '../../shared/common';
import type { GoalViewProps, SetManual } from '../../types';

/** The mastery tracks on a masteries goal, one card each, with every level as a tick. */
export default function MasteryList({ goal, ctx, setManualValue }: GoalViewProps) {
  const { catalogs } = useServices();
  const { data: details, error } = useLoad(catalogs.masteryDetails, []);

  const points = goal.region ? ctx.account?.masteryPoints?.[goal.region] : undefined;
  return (
    <Box sx={{ mt: 2 }}>
      {error && <Alert severity="error" sx={{ mb: 2 }}>Could not load mastery details from the GW2 API: {error}</Alert>}
      {points && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Mastery points in this region: <b>{points.earned - points.spent}</b> unspent · {points.spent} spent of {points.earned} earned
        </Typography>
      )}
      {ctx.account && !ctx.account.masteries && (
        <Alert severity="info" sx={{ mb: 2 }}>Your API key needs the "progression" permission to read masteries. Until then, tick levels yourself.</Alert>
      )}
      {(goal.unlocks || []).filter((u): u is MasteryUnlock => u.kind === 'mastery').map(u => (
        <MasteryCard key={u.id} fk={`u:${(goal.unlocks || []).indexOf(u)}`} u={u} goal={goal} ctx={ctx} detail={details?.[u.id]} setManualValue={setManualValue} />
      ))}
    </Box>
  );
}

function MasteryCard({ u, fk, ctx, detail, setManualValue }: {
  u: MasteryUnlock; fk: string; goal: Goal; ctx: ProgressContext; detail?: MasteryDetails[number]; setManualValue: SetManual;
}) {
  const st = masteryState(ctx, u);
  const celebrated = useCelebrate(st.done, u.id);
  const levels: MasteryDetails[number]['levels'] = detail?.levels || Array.from({ length: u.levels }, (_, i) => ({ name: `Level ${i + 1}` }));
  const next = levels[st.have];
  // Ticking level n means levels 1..n are trained; unticking it drops back to n-1
  const setLevel = (n: number, on: boolean) => setManualValue(st.tickKey, on ? n : n - 1);

  return (
    <Box data-focus={fk} sx={{ position: 'relative', mb: 1, borderRadius: 1 }}>
      {celebrated > 0 && <Shine key={celebrated} />}
      <Accordion disableGutters sx={{ '&:before': { display: 'none' } }} slotProps={{ transition: { unmountOnExit: true } }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Stack direction="row" sx={{ width: '100%', pr: 1, gap: 1.5, alignItems: 'flex-start' }}>
            <Avatar src={levels[Math.min(st.have, levels.length - 1)]?.icon} alt="" variant="rounded"
              sx={{ width: 36, height: 36, bgcolor: 'transparent', mt: 0.25 }} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2 }}>
                <Typography sx={{ fontWeight: 600 }}>{u.name}</Typography>
                <Typography sx={{ position: 'relative', fontVariantNumeric: 'tabular-nums', flex: 'none', fontWeight: st.done ? 700 : 400 }}
                  color={st.done ? 'success.main' : 'text.secondary'}>
                  {st.done && '✓ '}{st.have} / {u.levels}
                  {celebrated > 0 && <Burst key={celebrated} size={1.6} />}
                </Typography>
              </Stack>
              <Box sx={{ my: 0.75 }}><Progress value={st.have} max={u.levels} /></Box>
              <Typography variant="body2" color="text.secondary">
                {st.done ? 'Fully trained' : next ? `Next: ${next.name}${next.points ? ` · ${next.points} point${next.points === 1 ? '' : 's'}` : ''}` : ''}
              </Typography>
            </Box>
          </Stack>
        </AccordionSummary>
        <AccordionDetails sx={{ pt: 0 }}>
          {detail?.requirement && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{detail.requirement}</Typography>
          )}
          <List dense disablePadding>
            {levels.map((l, i) => {
              const n = i + 1;
              const trained = st.have >= n;
              const fromApi = st.api >= n;
              return (
                <ListItem key={i} divider={i < levels.length - 1} disableGutters sx={{ gap: 1, alignItems: 'center' }}>
                  <TickBox size="small" color="success" checked={trained} disabled={fromApi}
                    title={fromApi ? 'Trained on your account' : undefined}
                    onChange={e => setLevel(n, e.target.checked)} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2"><Box component="span" sx={strikeSx(trained)}>{l.name}</Box></Typography>
                    {l.description && <Typography variant="caption" color="text.secondary">{l.description}</Typography>}
                  </Box>
                  {!!l.points && <Chip size="small" variant="outlined" label={`${l.points} pt${l.points === 1 ? '' : 's'}`} sx={{ height: 20, fontSize: 11 }} />}
                  <SourceChip source={trained ? (fromApi ? 'api' : 'manual') : ''} />
                </ListItem>
              );
            })}
          </List>
          <Box sx={{ mt: 1 }}><WikiButton name={u.name} /></Box>
        </AccordionDetails>
      </Accordion>
    </Box>
  );
}
