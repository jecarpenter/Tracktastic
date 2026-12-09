import {
  Accordion, AccordionDetails, AccordionSummary, Box, List, ListItem, Stack, TextField, Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import LinkIcon from '@mui/icons-material/Link';
import type { BitNames, ProgressContext } from '@/domain/model';
import { achProgress, bitState, countState, wantedBits } from '@/domain/progress';
import { rewardSources } from '@/application/goals';
import { Burst, markTick, Shine, strikeSx, TickBox, useCelebrate } from '../../shared/celebrate';
import { Progress, SourceChip, WikiButton } from '../../shared/common';
import type { SetManual } from '../../types';

interface Props {
  id: number;
  ctx: ProgressContext;
  bitNames: BitNames;
  setManualValue: SetManual;
  /** Limits the card to the bits a goal picked (e.g. two relics out of a set). */
  only?: number[];
  /** Why the goal needs this achievement, for dependencies it doesn't list itself. */
  reasons?: string[];
}

export default function AchievementCard({ id, ctx, bitNames, setManualValue, only, reasons }: Props) {
  const def = ctx.defs[id];
  const p = achProgress(ctx, id, only);
  const complete = !!def && p.cur >= p.max;
  const celebrated = useCelebrate(complete);
  if (!def) {
    return <Accordion disabled><AccordionSummary>Achievement {id} not found</AccordionSummary></Accordion>;
  }
  const bits = def.bits?.length ? wantedBits(def, only) : [];
  const locked = ctx.account?.progress && !ctx.account.progress[id] && def.prerequisites?.length;

  return (
    <Box data-focus={`a:${id}`} sx={{ position: 'relative', mb: 1, borderRadius: 1 }}>
    {celebrated > 0 && <Shine key={celebrated} />}
    <Accordion disableGutters sx={{ '&:before': { display: 'none' } }} slotProps={{ transition: { unmountOnExit: true } }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Box sx={{ width: '100%', pr: 1 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2 }}>
            <Typography sx={{ fontWeight: 600 }}>{def.name}</Typography>
            <Typography sx={{ position: 'relative', fontVariantNumeric: 'tabular-nums', flex: 'none', fontWeight: complete ? 700 : 400 }}
              color={complete ? 'success.main' : 'text.secondary'}>
              {complete && '✓ '}{p.cur} / {p.max}
              {celebrated > 0 && <Burst key={celebrated} size={1.6} />}
            </Typography>
          </Stack>
          <Box sx={{ my: 0.75 }}><Progress value={p.cur} max={p.max} /></Box>
          <Typography variant="body2" color="text.secondary">
            {(def.requirement || def.description || '').replace(/\s+/g, ' ')}
            {locked ? ' · locked until its prerequisite is done' : ''}
          </Typography>
          {reasons?.map(r => (
            <Stack key={r} direction="row" sx={{ alignItems: 'center', gap: 0.5, mt: 0.5 }}>
              <LinkIcon sx={{ fontSize: 16, color: 'warning.main' }} />
              <Typography variant="body2" color="warning.main">Needed because: {r}</Typography>
            </Stack>
          ))}
        </Box>
      </AccordionSummary>

      <AccordionDetails sx={{ pt: 0 }}>
        {bits.length ? (
          <List dense disablePadding>
            {bits.map((i, n) => {
              const src = bitState(ctx, id, i);
              const { name, hint: own } = bitNames[`${id}:${i}`] || { name: `Step ${i + 1}`, hint: '' };
              // Items another achievement hands out: say where they come from
              const bit = def.bits![i];
              const from = bit?.type === 'Item' && bit.id ? rewardSources(bit.id, id) : [];
              const hint = [own, from.length && `Reward from ${from.map(a => ctx.defs[a]?.name || `achievement ${a}`).join(' or ')}`]
                .filter(Boolean).join(' · ');
              return (
                <ListItem key={i} divider={n < bits.length - 1} disableGutters sx={{ gap: 1, alignItems: 'center' }}>
                  <TickBox
                    size="small" color="success"
                    checked={!!src} disabled={src === 'api'}
                    title={src === 'api' ? 'Completed on your account' : undefined}
                    onChange={e => setManualValue(`b:${id}:${i}`, e.target.checked)}
                  />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2">
                      <Box component="span" sx={strikeSx(!!src)}>{name}</Box>
                    </Typography>
                    {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
                  </Box>
                  <SourceChip source={src} />
                  <WikiButton name={name} />
                </ListItem>
              );
            })}
          </List>
        ) : (
          <CountEditor id={id} name={def.name} ctx={ctx} setManualValue={setManualValue} />
        )}
      </AccordionDetails>
    </Accordion>
    </Box>
  );
}

function CountEditor({ id, name, ctx, setManualValue }: { id: number; name: string; ctx: ProgressContext; setManualValue: SetManual }) {
  const c = countState(ctx, id);
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
      <TextField
        size="small" type="number" label="Progress" sx={{ width: 110 }}
        value={c.value}
        slotProps={{ htmlInput: { min: 0, max: c.max } }}
        onChange={e => { markTick(); setManualValue(`c:${id}`, Math.max(0, +e.target.value || 0)); }}
      />
      <Typography color="text.secondary">/ {c.max}</Typography>
      {c.api > 0 && <Typography variant="body2" color="text.secondary">({c.api} from API)</Typography>}
      <WikiButton name={name} />
    </Stack>
  );
}
