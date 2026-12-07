import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, AppBar, Box, Button, Card, CardContent, Container, IconButton, Link, Snackbar, Toolbar, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import TuneIcon from '@mui/icons-material/Tune';
import PersonIcon from '@mui/icons-material/PersonOutlined';
import SyncIcon from '@mui/icons-material/Sync';
import { loadDefinitions, syncAccount } from './api';
import { DEFAULT_TRACKED, goalAchievementIds, resolveGoal } from './goals';
import { withDependencies } from './deps';
import { store, useStoredState } from './storage';
import KeyPanel from './components/KeyPanel';
import Scenery from './components/Scenery';
import GoalNav, { INVENTORY_VIEW, MAP_VIEW, MATERIALS_VIEW } from './components/GoalNav';
import InventoryPage from './components/InventoryPage';
import MapView from './components/MapView';
import GoalPage from './components/GoalPage';
import MaterialsTable from './components/MaterialsTable';
import ManageGoalsDialog from './components/ManageGoalsDialog';

const viewFromHash = () => decodeURIComponent(window.location.hash.replace(/^#\/?/, '')) || null;

export default function App() {
  // ----- the player's goals; paused ones are kept but left out of every view -----
  const [tracked, setTracked] = useStoredState('tracked', DEFAULT_TRACKED);
  const [defs, setDefs] = useState({});
  const [bitNames, setBitNames] = useState({});
  // Each goal also carries the achievements it depends on but doesn't list (see deps.js). Loading
  // those definitions can reveal further dependencies, so this settles over a few loads.
  const allGoals = useMemo(
    () => tracked.map(resolveGoal).filter(Boolean).map(g => withDependencies(g, defs, bitNames)),
    [tracked, defs, bitNames],
  );
  const goals = useMemo(() => allGoals.filter(g => !g.paused), [allGoals]);
  const allIds = useMemo(() => [...new Set(allGoals.flatMap(g => [...goalAchievementIds(g), ...(g.lookupIds || [])]))], [allGoals]);
  const idsKey = useMemo(() => [...allIds].sort((a, b) => a - b).join(','), [allIds]);
  const hasMaterials = goals.filter(g => g.materials).length > 1;

  const [view, setView] = useState(() => viewFromHash() || store.get('view', null));
  const activeView = (view === MATERIALS_VIEW && hasMaterials) || ((view === MAP_VIEW || view === INVENTORY_VIEW) && goals.length) ? view
    : goals.some(g => g.id === view) ? view : goals[0]?.id || null;

  // Views live in the URL hash so links and the back button work
  useEffect(() => {
    if (!activeView) return;
    store.set('view', activeView);
    if (viewFromHash() !== activeView) window.location.hash = '/' + activeView;
  }, [activeView]);
  useEffect(() => {
    const onHash = () => { const v = viewFromHash(); if (v) setView(v); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // ----- achievement definitions for whatever is tracked -----
  const [loadingDefs, setLoadingDefs] = useState(false);
  const [loadError, setLoadError] = useState('');
  const requested = useRef(new Set());
  const loadsInFlight = useRef(0);

  useEffect(() => {
    const missing = allIds.filter(id => !requested.current.has(id));
    if (!missing.length) return;
    missing.forEach(id => requested.current.add(id));
    setLoadingDefs(true);
    loadsInFlight.current++;
    loadDefinitions(missing)
      .then(r => {
        setDefs(d => ({ ...d, ...r.defs }));
        setBitNames(b => ({ ...b, ...r.bitNames }));
        setLoadError('');
      })
      .catch(err => { missing.forEach(id => requested.current.delete(id)); setLoadError(err.message); })
      .finally(() => { loadsInFlight.current--; setLoadingDefs(loadsInFlight.current > 0); });
  }, [idsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- account -----
  const [remember, setRemember] = useStoredState('remember', false);
  const [apiKey, setApiKey] = useState(() => (store.get('remember', false) ? store.get('key', '') : ''));
  const [account, setAccount] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    if (remember && apiKey.trim()) store.set('key', apiKey.trim());
    if (!remember) store.del('key');
  }, [remember, apiKey]);

  // The achievement set the last sync covered, so tracking a new goal can trigger a fresh one
  const syncedFor = useRef(null);
  const sync = useCallback(async () => {
    const key = apiKey.trim();
    if (!key) { setSyncError('Paste an API key first.'); return; }
    syncedFor.current = idsKey;
    setSyncing(true);
    setSyncError('');
    try {
      setAccount(await syncAccount(key, allIds));
    } catch (err) {
      setSyncError(err.message + (/invalid (key|access token)/i.test(err.message) ? ' (check the key was copied fully)' : ''));
      setAccountOpen(true);
    } finally {
      setSyncing(false);
    }
  }, [apiKey, allIds, idsKey]);

  // Sync on load with a remembered key, and again whenever a newly tracked goal adds achievements
  useEffect(() => {
    // Wait for definitions to settle so dependency discovery doesn't trigger a sync per round
    if (!apiKey.trim() || syncing || loadsInFlight.current || syncedFor.current === idsKey) return;
    if (!account && !remember) return;
    sync();
  }, [idsKey, account, remember, loadingDefs]); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- manual ticks -----
  const [manual, setManual] = useStoredState('manual', {});
  const setManualValue = useCallback((k, v) => {
    setManual(prev => {
      const next = { ...prev, [k]: v };
      if (!v) delete next[k];
      return next;
    });
  }, [setManual]);

  // ----- objectives the player moved to a different map -----
  const [mapOverrides, setMapOverrides] = useStoredState('mapOverrides', {});
  const setMapOverride = useCallback((k, mapId) => {
    setMapOverrides(prev => {
      const next = { ...prev, [k]: mapId };
      if (mapId == null) delete next[k];
      return next;
    });
  }, [setMapOverrides]);

  // ----- adding and removing goals -----
  const [manage, setManage] = useState({ open: false, tab: 'mine' });
  // A short notice with an Undo button, shared by remove and pause
  const [notice, setNotice] = useState(null);

  const addGoal = entry => {
    setTracked(t => (t.some(x => x.id === entry.id) ? t : [...t, entry]));
    setView(entry.id);
    setManage({ open: true, tab: 'mine' });
  };
  const setPaused = (id, paused) => setTracked(t => t.map(x => (x.id === id ? { ...x, paused } : x)));
  const pauseGoal = goal => {
    setPaused(goal.id, true);
    setNotice({ message: `Paused ${goal.name}. It stays in Manage goals.`, undo: () => { setPaused(goal.id, false); setView(goal.id); } });
  };
  const removeGoal = goal => {
    const index = tracked.findIndex(t => t.id === goal.id);
    const entry = tracked[index];
    setTracked(t => t.filter(x => x.id !== goal.id));
    setNotice({
      message: `Removed ${goal.name} from your goals`,
      undo: () => {
        setTracked(t => { const next = [...t]; next.splice(index, 0, entry); return next; });
        if (!entry.paused) setView(entry.id);
      },
    });
  };
  const undoNotice = () => { notice?.undo(); setNotice(null); };

  const ctx = useMemo(() => ({ defs, account, manual, defsLoaded: !loadingDefs }), [defs, account, manual, loadingDefs]);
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
                <IconButton aria-label="Sync now" onClick={sync} disabled={syncing}>
                  <SyncIcon sx={syncing ? { animation: 'spin 1s linear infinite', '@keyframes spin': { to: { transform: 'rotate(360deg)' } } } : null} />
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
                <InventoryPage account={account} apiKey={apiKey} goals={goals} ctx={ctx} bitNames={bitNames} />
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
          Tracktastic is a fan project and is not affiliated with ArenaNet or NCSOFT. Guild Wars 2 Â© ArenaNet, LLC.
          All rights reserved. Guild Wars, Guild Wars 2, ArenaNet and NCSOFT are trademarks of NCSOFT Corporation.
        </Typography>
      </Container>

      <KeyPanel
        open={accountOpen} onClose={() => setAccountOpen(false)}
        apiKey={apiKey} setApiKey={setApiKey} remember={remember} setRemember={setRemember}
        onSync={sync} syncing={syncing} account={account} error={syncError}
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
