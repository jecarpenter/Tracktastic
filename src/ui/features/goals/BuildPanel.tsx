import { Alert, Box, Button, Chip, List, ListItem, Paper, Stack, Typography } from '@mui/material';
import EditIcon from '@mui/icons-material/EditOutlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/ErrorOutlineOutlined';
import HelpIcon from '@mui/icons-material/HelpOutlineOutlined';
import type { SxProps, Theme } from '@mui/material';
import type { BitNames, Goal, ProgressContext } from '@/domain/model';
import { buildSets, checkBuild, isTwoHanded, type BuildCheck } from '@/domain/builds';
import { Shine, useCelebrate } from '../../shared/celebrate';

const TONE = (status: boolean | null | undefined) => (status === true ? 'success.main' : status === false ? 'warning.main' : 'text.disabled');
const StatusIcon = ({ status, sx, fontSize }: { status: boolean | null | undefined; sx?: SxProps<Theme>; fontSize?: 'small' }) => {
  const Icon = status === true ? CheckCircleIcon : status === false ? ErrorIcon : HelpIcon;
  return <Icon fontSize={fontSize} sx={[{ color: TONE(status) }, ...(Array.isArray(sx) ? sx : [sx])] as SxProps<Theme>} />;
};

/** The build's loadout and everything it still needs before it can be played. */
export default function BuildPanel({ goal, ctx, bitNames, onEdit }: { goal: Goal; ctx: ProgressContext; bitNames: BitNames; onEdit?: () => void }) {
  const b = goal.build!;
  const sets = buildSets(b);
  const rows = checkBuild(ctx, goal, bitNames);
  const met = rows.filter(r => r.status === true).length;
  const missing = rows.filter(r => r.status === false);
  const unknown = rows.filter(r => r.status == null).length;
  const ready = missing.length === 0 && unknown === 0;
  const celebrated = useCelebrate(ready, goal.id);
  const slot = (i: number, hand: 'main' | 'off') => rows.find(r => r.slot && r.slot.set === i && r.slot.hand === hand);
  const groups = [...new Set(rows.map(r => r.group))];

  return (
    <Box sx={{ mt: 2 }}>
      <Box sx={{ position: 'relative', borderRadius: 1, mb: 2 }}>
        {celebrated > 0 && <Shine key={celebrated} />}
        <Paper sx={{ p: 2 }}>
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}>
            <Typography variant="h6" component="h3" sx={{ flex: 1 }}>{b.elite || 'Core'} {b.profession}</Typography>
            {onEdit && <Button size="small" variant="outlined" startIcon={<EditIcon />} onClick={onEdit}>Edit build</Button>}
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }}>
            {sets.map((set, i) => (
              <Box key={i} sx={{ flex: 1 }}>
                <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                  {sets.length === 1 ? 'Weapons' : `Weapon set ${i + 1}`}
                </Typography>
                <Stack direction="row" sx={{ gap: 1 }}>
                  {isTwoHanded(set[0])
                    ? <Slot label="Two-handed" weapon={set[0]} row={slot(i, 'main')} wide />
                    : <><Slot label="Main hand" weapon={set[0]} row={slot(i, 'main')} /><Slot label="Off hand" weapon={set[1]} row={slot(i, 'off')} /></>}
                </Stack>
              </Box>
            ))}
          </Stack>
        </Paper>
      </Box>

      {ready ? (
        <Alert severity="success" sx={{ mb: 2 }}>Ready to play: every requirement for this build is met.</Alert>
      ) : (
        <Alert severity={missing.length ? 'warning' : 'info'} sx={{ mb: 2 }}>
          {met} of {rows.length} requirements met.
          {missing.length > 0 && ` Still needed: ${missing.map(r => r.label).join(', ')}.`}
          {unknown > 0 && ` ${unknown} can't be checked until your account is connected.`}
        </Alert>
      )}

      {groups.map(g => (
        <Box key={g}>
          <Typography variant="overline" component="h3" color="text.secondary" sx={{ display: 'block', mt: 2, mb: 1, fontWeight: 700 }}>{g}</Typography>
          <Paper>
            <List disablePadding>
              {rows.filter(r => r.group === g).map((r, i, list) => (
                <ListItem key={r.key} divider={i < list.length - 1} sx={{ gap: 1.5, alignItems: 'flex-start' }}>
                  <StatusIcon status={r.status} fontSize="small" />
                  <Box sx={{ flex: 1, minWidth: 0, mt: -0.25 }}>
                    <Typography sx={{ fontWeight: 600 }}>{r.label}</Typography>
                    <Typography variant="body2" color="text.secondary">{r.detail}</Typography>
                  </Box>
                  {r.status === false && <Chip size="small" color="warning" variant="outlined" label="Needed" sx={{ height: 20, fontSize: 11 }} />}
                </ListItem>
              ))}
            </List>
          </Paper>
        </Box>
      ))}
      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
        Unlocks the API can't see yet can be ticked on the other tabs, and the checks here follow them.
      </Typography>
    </Box>
  );
}

function Slot({ label, weapon, row, wide }: { label: string; weapon: string; row?: BuildCheck; wide?: boolean }) {
  const status = weapon ? row?.status : undefined;
  return (
    <Box sx={{
      flex: wide ? 2 : 1, minWidth: 0, p: 1.25, borderRadius: 1.5, border: 1,
      borderColor: status === undefined ? 'divider' : TONE(status),
      borderStyle: weapon ? 'solid' : 'dashed',
      bgcolor: 'action.hover',
    }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{label}</Typography>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}>
        <Typography sx={{ fontWeight: 600 }} color={weapon ? 'text.primary' : 'text.disabled'}>{weapon || 'Empty'}</Typography>
        {weapon && <StatusIcon status={status} sx={{ fontSize: 16 }} />}
      </Stack>
    </Box>
  );
}
