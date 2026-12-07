import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  Alert, AppBar, Box, Button, Card, CardContent, Container, IconButton, Link, Snackbar, Toolbar, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import TuneIcon from '@mui/icons-material/Tune';
import PersonIcon from '@mui/icons-material/PersonOutlined';
import SyncIcon from '@mui/icons-material/Sync';
import type { Goal, ProgressContext, TrackedEntry } from '@/domain/model';
import type { MapId } from '@/domain/maps';
import { useServices } from './services';
import { useGoals } from './hooks/useGoals';
import { useAccount } from './hooks/useAccount';
import { useStoredRecord } from './hooks/useStoredRecord';
import { INVENTORY_VIEW, MAP_VIEW, MATERIALS_VIEW } from './views';
import Scenery from './shared/Scenery';
import KeyPanel from './features/account/KeyPanel';
import GoalNav from './features/goals/GoalNav';
import GoalPage from './features/goals/GoalPage';
import MaterialsTable from './features/goals/MaterialsTable';
import InventoryPage from './features/inventory/InventoryPage';
import MapView from './features/map/MapView';
import ManageGoalsDialog, { type ManageTab } from './features/manage/ManageGoalsDialog';

const viewFromHash = () => decodeURIComponent(window.location.hash.replace(/^#\/?/, '')) || null;

/** The page shell: header, goal navigation and whichever view is open. State lives in the hooks. */
export default function App() {
  const { store, catalogs } = useServices();
  const {
    allGoals, goals, defs, bitNames, achievementIds, idsKey, loading, error: loadError, busy,
    addGoal: trackGoal, setPaused, removeGoal: untrackGoal,
  } = useGoals();
  const {
    apiKey, setApiKey, remember, setRemember, account, syncing, error: syncError, sync,
  } = useAccount({ achievementIds, idsKey, loading, isBusy: busy });
  const [manual, setManualValue] = useStoredRecord<number | boolean>('manual');
  const [mapOverrides, setMapOverride] = useStoredRecord<MapId>('mapOverrides');
  const [accountOpen, setAccountOpen] = useState(false);

  // ----- which view is open; it lives in the URL hash so links and the back button work -----
  const hasMaterials = goals.filter(g => g.materials).length > 1;
  const [view, setView] = useState<string | null>(() => viewFromHash() || store.get<string | null>('view', null));
  const activeView = (view === MATERIALS_VIEW && hasMaterials) || ((view === MAP_VIEW || view === INVENTORY_VIEW) && goals.length) ? view
    : goals.some(g => g.id === view) ? view : goals[0]?.id || null;
  useEffect(() => {
    if (!activeView) return;
    store.set('view', activeView);
    if (viewFromHash() !== activeView) window.location.hash = '/' + activeView;
  }, [store, activeView]);
  useEffect(() => {
    const onHash = () => { const v = viewFromHash(); if (v) setView(v); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // ----- adding, pausing and removing goals, with an Undo notice -----
  const [manage, setManage] = useState<{ open: boolean; tab: ManageTab }>({ open: false, tab: 'mine' });
  const [notice, setNotice] = useState<{ message: string; undo: () => void } | null>(null);

  const addGoal = (entry: TrackedEntry) => {
    trackGoal(entry);
    setView(entry.id);
    setManage({ open: true, tab: 'mine' });
  };
  const pauseGoal = (goal: Goal) => {
    setPaused(goal.id, true);
    setNotice({ message: `Paused ${goal.name}. It stays in Manage goals.`, undo: () => { setPaused(goal.id, false); setView(goal.id); } });
  };
  const removeGoal = (goal: Goal) => {
    const restore = untrackGoal(goal.id);
    setNotice({
      message: `Removed ${goal.name} from your goals`,
      undo: () => { restore(); if (!goal.paused) setView(goal.id); },
    });
  };
  const undoNotice = () => { notice?.undo(); setNotice(null); };

  const syncNow = async () => { if (!(await sync())) setAccountOpen(true); };

  const wardrobeTotals = useSyncExternalStore(catalogs.subscribeWardrobeTotals, catalogs.wardrobeTotals);
  const ctx = useMemo<ProgressContext>(
    () => ({ defs, account, manual, defsLoaded: !loading, wardrobeTotals }),
    [defs, account, manual, loading, wardrobeTotals],
  );
  const activeGoal = goals.find(g => g.id === activeView);

  return (
    <>
      <Scenery />
      <AppBar position="sticky" color="inherit" elevation={0} sx={theme => ({
        borderBottom: 1, borderColor: 'rgba(154, 107, 20, .22)', boxShadow: 'none',
        backgroundColor: 'rgba(250, 247, 240, .72)', backdropFilter: 'blur(12px)',
        ...theme.applyStyles('dark', { backgroundColor: 'rgba(11, 13, 18, .62)', borderColor: 'rgba(224, 179, 84, .18)' }),
      })}>
        <Toolbar>
          <Typography variant="h6" component="h1" sx={theme => ({
            flex: 1, fontWeight: 700, fontSize: 22, letterSpacing: 1,
            background: 'linear-gradient(180deg, #b8862c, #7a520c)',
            WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
            ...theme.applyStyles('dark', { background: 'linear-gradient(180deg, #fbe7ae 10%, #d9a441 60%, #a8741f)', WebkitBackgroundClip: 'text', backgroundClip: 'text' }),
          })}>
            Tracktastic
          </Typography>
          {account && apiKey.trim() && (
            <Tooltip title={`Synced ${account.syncedAt.toLocaleTimeString()}`}>
              <span>
                <IconButton aria-label="Sync now" onClick={syncNow} disabled={syncing}>
                  <SyncIcon sx={syncing ? { animation: 'spin 1s linear infinite', '@keyframes spin': { to: { transform: 'rotate(360deg)' } } } : undefined} />
                </IconButton>
              </span>
            </Tooltip>
          )}
          <Button
            variant={account ? 'text' : 'contained'} startIcon={<PersonIcon />} onClick={() => setAccountOpen(true)}
            color={syncError ? 'error' : account?.missing.length ? 'warning' : 'primary'}
          >
            {account ? account.name || 'Account' : 'Connect account'}
          </Button>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
        {loadError && <Alert severity="error" sx={{ mb: 2 }}>Could not load achievement data from the GW2 API: {loadError}</Alert>}

        {goals.length === 0 ? (
          <Card sx={{ maxWidth: 560, mx: 'auto', mt: 6, textAlign: 'center' }}>
            {allGoals.length === 0 ? (
              <CardContent sx={{ py: 5 }}>
                <Typography variant="h5" sx={{ fontWeight: 700 }}>What are you working toward?</Typography>
                <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>
                  Pick a legendary, a mount or any set of achievements, and Tracktastic will keep a checklist of what's left.
                </Typography>
                <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={() => setManage({ open: true, tab: 'featured' })}>
                  Add your first goal
                </Button>
              </CardContent>
            ) : (
              <CardContent sx={{ py: 5 }}>
                <Typography variant="h5" sx={{ fontWeight: 700 }}>Nothing is being tracked right now</Typography>
                <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>
                  All {allGoals.length} of your goals are paused. Switch some back on to see them here and on the map.
                </Typography>
                <Button variant="contained" size="large" startIcon={<TuneIcon />} onClick={() => setManage({ open: true, tab: 'mine' })}>
                  Manage goals
                </Button>
              </CardContent>
            )}
          </Card>
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '260px minmax(0, 1fr)' }, gap: 3, alignItems: 'start' }}>
            <GoalNav goals={goals} ctx={ctx} active={activeView} onSelect={setView}
              onManage={() => setManage({ open: true, tab: 'mine' })} pausedCount={allGoals.length - goals.length} showMaterials={hasMaterials} />
            <Box component="main" sx={{ minWidth: 0 }}>
              {activeView === MAP_VIEW ? (
                <MapView goals={goals} ctx={ctx} bitNames={bitNames} setManualValue={setManualValue}
                  overrides={mapOverrides} setOverride={setMapOverride} />
              ) : activeView === INVENTORY_VIEW ? (
                <InventoryPage account={account} apiKey={apiKey} goals={goals} ctx={ctx} />
              ) : activeView === MATERIALS_VIEW ? (
                <>
                  <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>All materials</Typography>
                  <Typography color="text.secondary" sx={{ mb: 2 }}>
                    What every tracked goal needs together. Mystic Clovers come from forging Mystic Coins, Ectoplasm,
                    Obsidian Shards and Spirit Shards, and that cost isn't listed here.
                  </Typography>
                  <MaterialsTable goals={goals.filter(g => g.materials)} ctx={ctx} />
                </>
              ) : activeGoal && (
                <GoalPage key={activeGoal.id} goal={activeGoal} ctx={ctx} bitNames={bitNames}
                  setManualValue={setManualValue} onRemove={removeGoal} onPause={pauseGoal} />
              )}
            </Box>
          </Box>
        )}

        <Typography variant="body2" color="text.secondary" sx={{ mt: 5 }}>
          Account data from the API can lag a few minutes behind the game. Ticks marked API come from your account;
          manual ticks are saved in this browser only. Data from the{' '}
          <Link href="https://wiki.guildwars2.com/wiki/API:Main" target="_blank" rel="noopener">Guild Wars 2 API</Link> and wiki.
        </Typography>
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1, opacity: 0.8 }}>
          Tracktastic is a fan project and is not affiliated with ArenaNet or NCSOFT. Guild Wars 2 © ArenaNet, LLC.
          All rights reserved. Guild Wars, Guild Wars 2, ArenaNet and NCSOFT are trademarks of NCSOFT Corporation.
        </Typography>
      </Container>

      <KeyPanel
        open={accountOpen} onClose={() => setAccountOpen(false)}
        apiKey={apiKey} setApiKey={setApiKey} remember={remember} setRemember={setRemember}
        onSync={syncNow} syncing={syncing} account={account} error={syncError}
      />
      <ManageGoalsDialog
        open={manage.open} tab={manage.tab} onTab={tab => setManage(m => ({ ...m, tab }))}
        onClose={() => setManage(m => ({ ...m, open: false }))}
        goals={allGoals} ctx={ctx} onAdd={addGoal} onPause={setPaused} onRemove={removeGoal}
        onOpen={id => { setView(id); setManage(m => ({ ...m, open: false })); }}
      />
      <Snackbar
        open={!!notice} autoHideDuration={6000} onClose={(_, reason) => reason !== 'clickaway' && setNotice(null)}
        message={notice?.message}
        action={<Button color="primary" size="small" onClick={undoNotice}>Undo</Button>}
      />
    </>
  );
}
