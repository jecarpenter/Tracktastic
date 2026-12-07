import { Dialog, DialogTitle, IconButton, Tab, Tabs, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import type { Goal, ProgressContext, TrackedEntry } from '@/domain/model';
import AchievementPicker from './AchievementPicker';
import BuildKit from './BuildKit';
import FeaturedGoals from './FeaturedGoals';
import MyGoals from './MyGoals';

export type ManageTab = 'mine' | 'featured' | 'kit' | 'build';

interface Props {
  open: boolean;
  tab: ManageTab;
  onTab: (tab: ManageTab) => void;
  onClose: () => void;
  goals: Goal[];
  ctx: ProgressContext;
  onAdd: (entry: TrackedEntry) => void;
  onPause: (id: string, paused: boolean) => void;
  onRemove: (goal: Goal) => void;
  onOpen: (id: string) => void;
}

/** The player's goal list (with a tracking switch on each), plus the ways to add more. */
export default function ManageGoalsDialog({ open, tab, onTab, onClose, goals, ctx, onAdd, onPause, onRemove, onOpen }: Props) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('md'));

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} fullWidth maxWidth="md"
      slotProps={{ paper: { sx: { height: { md: '85vh' } } } }}>
      <DialogTitle sx={{ pr: 6 }}>
        Manage goals
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: 'absolute', right: 8, top: 8 }}><CloseIcon /></IconButton>
      </DialogTitle>
      <Tabs value={tab} onChange={(_, v: ManageTab) => onTab(v)} variant="scrollable" sx={{ px: 3, borderBottom: 1, borderColor: 'divider' }}>
        <Tab value="mine" label={`My goals (${goals.length})`} />
        <Tab value="featured" label="Add featured" />
        <Tab value="kit" label="Build kit" />
        <Tab value="build" label="Build your own" />
      </Tabs>
      {tab === 'mine' && <MyGoals goals={goals} ctx={ctx} onPause={onPause} onRemove={onRemove} onOpen={onOpen} onBrowse={() => onTab('featured')} />}
      {tab === 'featured' && <FeaturedGoals goals={goals} onAdd={onAdd} />}
      {tab === 'kit' && <BuildKit onAdd={onAdd} />}
      {tab === 'build' && <AchievementPicker onAdd={onAdd} />}
    </Dialog>
  );
}
