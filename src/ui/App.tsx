import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  Alert, AppBar, Box, Button, CircularProgress, Container, IconButton, Link, Snackbar, Toolbar, Tooltip, Typography,
} from '@mui/material';
import PersonIcon from '@mui/icons-material/PersonOutlined';
import SyncIcon from '@mui/icons-material/Sync';
import type { Goal, ProgressContext, TrackedEntry } from '@/domain/model';
import type { MapId } from '@/domain/maps';
import { useServices } from './services';
import { useGoals } from './hooks/useGoals';
import { useAccount } from './hooks/useAccount';
import { useStoredRecord } from './hooks/useStoredRecord';
import { useCloudSync } from './hooks/useCloudSync';
import { COLLECTIONS_VIEW, COMPLETED_VIEW, HOME_VIEW, INVENTORY_VIEW, MAP_VIEW, MATERIALS_VIEW, PROFILE_VIEW, TODAY_VIEW } from './views';
import ProfilePage from './features/profile/ProfilePage';
import { assignGoal, type CharacterPrefs } from '@/domain/characters';
import EditBuild from './features/goals/EditBuild';
import { useStoredState } from './hooks/useStoredState';
import HomePage from './features/home/HomePage';
import Scenery from './shared/Scenery';
import { SitesMenu, SitesPanel } from './shared/UsefulSites';
import KeyPanel from './features/account/KeyPanel';
import AccountStats from './features/account/AccountStats';
import { GoalsPanel, MobileNav, PageNav } from './features/goals/GoalNav';
import GoalPage from './features/goals/GoalPage';
import RecipePlanner, { goalRecipeItem } from './features/goals/RecipePlanner';
import InventoryPage from './features/inventory/InventoryPage';
import MapView from './features/map/MapView';
import TodayPage from './features/today/TodayPage';
import CollectionsPage from './features/collections/CollectionsPage';
import CompletedPage from './features/completed/CompletedPage';
import ManageGoalsDialog, { type ManageTab } from './features/manage/ManageGoalsDialog';

const viewFromHash = () => decodeURIComponent(window.location.hash.replace(/^#\/?/, '')) || null;

/** The page shell: header, goal navigation and whichever view is open. State lives in the hooks. */
export default function App() {
  const { catalogs } = useServices();
  const {
    allGoals, goals, completed, defs, bitNames, achievementIds, idsKey, loading, error: loadError, busy,
    addGoal: trackGoal, setPaused, setCompleted, removeGoal: untrackGoal, updateGoal, renameGoal, setFocus,
  } = useGoals();
  const {
    apiKey, setApiKey, remember, setRemember, account, syncing, error: syncError, sync, pending,
  } = useAccount({ achievementIds, idsKey, loading, isBusy: busy });
  const cloud = useCloudSync(account, apiKey);
  const [manual, setManualValue] = useStoredRecord<number | boolean>('manual');
  const [mapOverrides, setMapOverride] = useStoredRecord<MapId>('mapOverrides');
  // The main character, and which goals belong to which character; synced with the goals
  const [characterPrefs, setCharacterPrefs] = useStoredState<CharacterPrefs>('characterPrefs', {});
  const [accountOpen, setAccountOpen] = useState(false);

  // ----- which view is open; it lives in the URL hash so links and the back button work -----
  // All materials adds up the shopping lists of the goals that make an item, once there are two
  const recipeGoals = goals.filter(g => goalRecipeItem(g));
  const hasMaterials = recipeGoals.length > 1;
  // The side navigation appears once there's something to navigate: goals, or a connected account
  const hasNav = goals.length > 0 || completed.length > 0 || !!account;
  // The site's bare address opens Home; only a page named in the URL opens that page
  const [view, setView] = useState<string | null>(viewFromHash);
  const activeView = (view === MATERIALS_VIEW && hasMaterials) || (view === MAP_VIEW && goals.length) || (view === INVENTORY_VIEW && hasNav)
    || view === TODAY_VIEW || view === COLLECTIONS_VIEW || view === COMPLETED_VIEW || view === PROFILE_VIEW ? view
    : [...goals, ...completed].some(g => g.id === view) ? view : view === HOME_VIEW || !view ? HOME_VIEW : goals[0]?.id || HOME_VIEW;
  useEffect(() => {
    if (viewFromHash() === activeView) return;
    // Filling in a bare address replaces it, so Back doesn't land on the same page twice
    if (!viewFromHash()) window.history.replaceState(null, '', '#/' + activeView);
    else window.location.hash = '/' + activeView;
  }, [activeView]);
  useEffect(() => {
    const onHash = () => setView(viewFromHash() || HOME_VIEW);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // ----- adding, pausing and removing goals, with an Undo notice -----
  const [manage, setManage] = useState<{ open: boolean; tab: ManageTab }>({ open: false, tab: 'mine' });
  const [notice, setNotice] = useState<{ message: string; undo: () => void } | null>(null);

  const addGoal = (entry: TrackedEntry) => {
    // Adding a goal already completed brings it back to tracking
    if (completed.some(g => g.id === entry.id)) setCompleted(entry.id, false);
    else trackGoal(entry);
    setView(entry.id);
    setManage({ open: true, tab: 'mine' });
  };
  const pauseGoal = (goal: Goal) => {
    setPaused(goal.id, true);
    setNotice({ message: `Paused ${goal.name}. It stays in Manage goals.`, undo: () => { setPaused(goal.id, false); setView(goal.id); } });
  };
  // The Complete button: the goal moves to the Completed page, which opens with it shining
  const [fresh, setFresh] = useState<string | null>(null);
  const completeGoal = (goal: Goal) => {
    setCompleted(goal.id, true);
    setFresh(goal.id);
    setView(COMPLETED_VIEW);
    setNotice({ message: `${goal.name} completed!`, undo: () => { setCompleted(goal.id, false); setView(goal.id); } });
  };
  // A gear plan from the profile: the gear goal, its runes and sigils, and the legendaries it needs, all given to the character
  const createGearGoal = (character: string | undefined, entries: TrackedEntry[], legendaryGoals: string[], removed: string[] = []) => {
    // Edits keep their ids: those goals change in place, anything new is tracked
    entries.forEach(e => (allGoals.some(g => g.id === e.id) ? updateGoal(e) : trackGoal(e)));
    // Never remove a goal this save keeps
    removed.filter(id => !entries.some(e => e.id === id)).forEach(id => untrackGoal(id));
    legendaryGoals.forEach(id => {
      const existing = allGoals.find(g => g.id === id);
      if (!existing) trackGoal({ id, type: 'featured' });
      else if (existing.completedAt) setCompleted(id, false);
      else if (existing.paused) setPaused(id, false);
    });
    if (character) setCharacterPrefs(p => [...entries.map(e => e.id), ...legendaryGoals].reduce((acc, id) => assignGoal(acc, id, character), p));
    setView(entries[0].id);
  };
  // The Build tab's Edit build: a gear goal reopens the planner, a plain build its spec and weapons
  const [editingBuild, setEditingBuild] = useState<Goal | null>(null);
  const reopenGoal = (goal: Goal) => {
    setCompleted(goal.id, false);
    setView(goal.id);
  };
  const removeGoal = (goal: Goal) => {
    const restore = untrackGoal(goal.id);
    setNotice({
      message: `Removed ${goal.name} from your goals`,
      undo: () => { restore(); if (!goal.paused) setView(goal.id); },
    });
  };
  // Home's switches. Off untracks a ready-made goal (its ticks stay) but only pauses the player's own,
  // whose definition would otherwise be lost
  const trackGoals = (ids: string[], on: boolean) => {
    const undo: (() => void)[] = [], names: string[] = [];
    ids.forEach(id => {
      const existing = allGoals.find(g => g.id === id);
      if (on) {
        if (!existing) trackGoal({ id, type: 'featured' });
        else if (existing.completedAt) setCompleted(id, false);
        else if (existing.paused) setPaused(id, false);
      } else if (existing && !existing.paused) {
        names.push(existing.name);
        if (existing.type === 'custom') { setPaused(id, true); undo.push(() => setPaused(id, false)); }
        else undo.push(untrackGoal(id));
      }
    });
    // Ready-made goals vanish from Home when switched off, so offer the way back
    if (undo.length) {
      setNotice({
        message: names.length === 1 ? `Stopped tracking ${names[0]}` : `Stopped tracking ${names.length} goals`,
        // Put them back last-removed first, so each returns to its old place
        undo: () => [...undo].reverse().forEach(u => u()),
      });
    }
  };
  // A collection's goal: tracked (or resumed) on first open
  const openCollection = (id: string) => {
    const existing = allGoals.find(g => g.id === id);
    if (!existing) trackGoal({ id, type: 'featured' });
    else if (existing.paused) setPaused(id, false);
    setView(id);
  };
  const undoNotice = () => { notice?.undo(); setNotice(null); };

  const syncNow = async () => { if (!(await sync())) setAccountOpen(true); };
  // Syncing from the account dialog closes it and lands on Home, where every goal's progress shows
  const connect = async () => {
    if (await sync()) { setAccountOpen(false); setView(HOME_VIEW); }
  };
  // If the account connects by itself while the dialog is open (the sync a remembered key starts on
  // load), there's nothing left to do there, so it closes. Opened while already connected, it stays.
  const [wasConnected, setWasConnected] = useState(!!account);
  if (wasConnected !== !!account) {
    setWasConnected(!!account);
    if (account) setAccountOpen(false);
  }

  const wardrobeTotals = useSyncExternalStore(catalogs.subscribeWardrobeTotals, catalogs.wardrobeTotals);
  const ctx = useMemo<ProgressContext>(
    () => ({ defs, account, manual, defsLoaded: !loading, wardrobeTotals }),
    [defs, account, manual, loading, wardrobeTotals],
  );
  const activeGoal = goals.find(g => g.id === activeView) || completed.find(g => g.id === activeView);
  const navProps = {
    goals, ctx, active: activeView, onSelect: setView, showMaterials: hasMaterials,
    onManage: () => setManage({ open: true, tab: 'mine' }), pausedCount: allGoals.filter(g => g.paused && !g.completedAt).length,
    completedCount: completed.length,
  };
  const openAccount = () => setAccountOpen(true);
  const page = activeView === TODAY_VIEW ? <TodayPage account={account} apiKey={apiKey} onConnect={openAccount} />
    : activeView === PROFILE_VIEW ? (
      <ProfilePage account={account} ctx={ctx} goals={goals} completed={completed} prefs={characterPrefs}
        setPrefs={setCharacterPrefs} onOpen={setView} onConnect={openAccount} onCreateGear={createGearGoal} />
    )
    : activeView === COMPLETED_VIEW ? <CompletedPage goals={completed} fresh={fresh} onOpen={setView} onReopen={reopenGoal} />
    : activeView === COLLECTIONS_VIEW ? <CollectionsPage ctx={ctx} goals={allGoals} setManualValue={setManualValue} onTrack={openCollection} onConnect={openAccount} />
      : null;
  const home = (
    <HomePage goals={allGoals} ctx={ctx} bitNames={bitNames} setManualValue={setManualValue} connected={!!account} accountName={account?.name}
      onAddGoal={() => setManage({ open: true, tab: 'featured' })} onBuild={() => setManage({ open: true, tab: 'build' })}
      onConnect={() => setAccountOpen(true)} onOpen={setView} onTrack={trackGoals} />
  );

  return (
    <>
      <Scenery />
      {/* A full-height column, so the footer sits at the bottom even on a short page */}
      <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar position="sticky" color="inherit" elevation={0} sx={theme => ({
        borderBottom: 1, borderColor: 'rgba(154, 107, 20, .22)', boxShadow: 'none',
        backgroundColor: 'rgba(250, 247, 240, .72)', backdropFilter: 'blur(12px)',
        ...theme.applyStyles('dark', { backgroundColor: 'rgba(11, 13, 18, .62)', borderColor: 'rgba(224, 179, 84, .18)' }),
      })}>
        <Toolbar>
          <Box sx={{ flex: 1 }}>
            <Link href={`#/${HOME_VIEW}`} underline="none" onClick={() => setView(HOME_VIEW)} aria-label="Tracktastic home"
              sx={{ display: 'inline-flex', alignItems: 'center' }}>
              <Typography variant="h6" component="h1" sx={theme => ({
                fontWeight: 700, fontSize: 22, letterSpacing: 1,
                background: 'linear-gradient(180deg, #b8862c, #7a520c)',
                WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
                ...theme.applyStyles('dark', { background: 'linear-gradient(180deg, #fbe7ae 10%, #d9a441 60%, #a8741f)', WebkitBackgroundClip: 'text', backgroundClip: 'text' }),
              })}>
                Tracktastic
              </Typography>
              <Box component="img" src={`${import.meta.env.BASE_URL}event-flag.png`} alt=""
                // Pulled in over the title's trailing letter spacing and the image's empty margin, so it reads as part of the word
                sx={{ width: 30, height: 30, display: 'block', ml: '-6px', mt: '-4px' }} />
            </Link>
          </Box>
          <AccountStats account={account} apiKey={apiKey} />
          <SitesMenu />
          <Button
            variant={account ? 'text' : 'contained'} startIcon={<PersonIcon />} onClick={() => setAccountOpen(true)}
            color={syncError ? 'error' : account?.missing.length ? 'warning' : 'primary'}
            // Hidden while the account is on its way, so it doesn't flash "Connect account" first
            sx={pending ? { visibility: 'hidden' } : undefined}
          >
            {account ? account.name || 'Account' : 'Connect account'}
          </Button>
          {account && apiKey.trim() && (
            <Tooltip title={syncing ? `Updating (last synced ${account.syncedAt.toLocaleString()})` : `Synced ${account.syncedAt.toLocaleTimeString()}`}>
              <span>
                <IconButton aria-label="Sync now" onClick={syncNow} disabled={syncing}>
                  <SyncIcon sx={syncing ? { animation: 'spin 1s linear infinite', '@keyframes spin': { to: { transform: 'rotate(360deg)' } } } : undefined} />
                </IconButton>
              </span>
            </Tooltip>
          )}
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 3 }, flex: 1 }}>
        {loadError && <Alert severity="error" sx={{ mb: 2 }}>Could not load achievement data from the GW2 API: {loadError}</Alert>}

        {pending ? (
          // A remembered account is on its way: wait here rather than show the signed-out page first
          // It fades in after a moment, so the quick case (the kept copy, in a tenth of a second) doesn't flicker
          <Box component="main" role="status" sx={{
            display: 'grid', placeItems: 'center', gap: 2, py: 12, opacity: 0,
            animation: 'fadeIn .3s ease-out .4s forwards', '@keyframes fadeIn': { to: { opacity: 1 } },
          }}>
            <CircularProgress />
            <Typography color="text.secondary">Loading your account…</Typography>
          </Box>
        ) : !hasNav ? (
          <Box component="main" sx={{ maxWidth: 960, mx: 'auto' }}>{page || home}</Box>
        ) : (
          // Phones: tabs above the page. Tablets: pages and goals stacked on the left. Wide: pages left, goals right.
          <Box sx={{
            display: 'grid', gap: 3, alignItems: 'start',
            gridTemplateColumns: { xs: '1fr', md: '250px minmax(0, 1fr)', lg: '240px minmax(0, 1fr) 270px' },
            gridTemplateRows: { md: 'auto 1fr', lg: 'auto' },
            gridTemplateAreas: { xs: '"mobile" "main"', md: '"pages main" "goals main"', lg: '"pages main goals"' },
          }}>
            <Box sx={{ gridArea: 'mobile', display: { md: 'none' } }}><MobileNav {...navProps} /></Box>
            <Box sx={{ gridArea: 'pages', display: { xs: 'none', md: 'block' }, position: { lg: 'sticky' }, top: 80 }}>
              <PageNav goals={goals} active={activeView} onSelect={setView} completedCount={completed.length} />
              <Box sx={{ mt: 2 }}><SitesPanel /></Box>
            </Box>
            <Box sx={{
              gridArea: 'goals', display: { xs: 'none', md: 'block' },
              position: { lg: 'sticky' }, top: 80, maxHeight: { lg: 'calc(100vh - 100px)' }, overflowY: { lg: 'auto' }, borderRadius: 1,
            }}>
              <GoalsPanel {...navProps} />
            </Box>
            <Box component="main" sx={{ gridArea: 'main', minWidth: 0 }}>
              {page || (activeView === HOME_VIEW ? home : activeView === MAP_VIEW ? (
                <MapView goals={goals} ctx={ctx} bitNames={bitNames} setManualValue={setManualValue}
                  overrides={mapOverrides} setOverride={setMapOverride} />
              ) : activeView === INVENTORY_VIEW ? (
                <InventoryPage account={account} apiKey={apiKey} goals={goals} ctx={ctx} onConnect={openAccount} />
              ) : activeView === MATERIALS_VIEW ? (
                <>
                  <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>All materials</Typography>
                  <Typography color="text.secondary">
                    One shopping list for {recipeGoals.map(g => g.name).join(', ')}, drawing on what you have only once.
                    Choices you make in a recipe tree apply here and on each goal.
                  </Typography>
                  <RecipePlanner goals={recipeGoals} ctx={ctx} />
                </>
              ) : activeGoal && (
                <GoalPage key={activeGoal.id} goal={activeGoal} ctx={ctx} bitNames={bitNames}
                  setManualValue={setManualValue} onRemove={removeGoal} onPause={pauseGoal}
                  onComplete={completeGoal} onReopen={reopenGoal} onFocus={(g, key) => setFocus(g.id, key)}
                  onEditBuild={activeGoal.type === 'custom' && activeGoal.build ? setEditingBuild : undefined}
                  onRename={activeGoal.type === 'custom' ? (g, name) => renameGoal(g.id, name) : undefined} />
              ))}
            </Box>
          </Box>
        )}
      </Container>

      <Box component="footer" sx={theme => ({
        mt: 5, py: 0.75, borderTop: 1, '& p': { lineHeight: 1.4 }, borderColor: 'rgba(154, 107, 20, .22)', backgroundColor: 'rgba(255, 255, 255, .6)',
        backdropFilter: 'blur(8px)',
        ...theme.applyStyles('dark', { backgroundColor: 'rgba(11, 13, 18, .62)', borderColor: 'rgba(224, 179, 84, .18)' }),
      })}>
        <Container maxWidth="xl">
          <Typography variant="caption" color="text.secondary" component="p">
            Ticks marked API come from your account;
            manual ticks are saved in this browser, and to your account when sync is on. Data from the{' '}
            <Link href="https://wiki.guildwars2.com/wiki/API:Main" target="_blank" rel="noopener">Guild Wars 2 API</Link> and wiki.
          </Typography>
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.25, opacity: 0.75 }}>
            Tracktastic is a fan project and is not affiliated with ArenaNet or NCSOFT. Guild Wars 2 © ArenaNet, LLC.
            All rights reserved. Guild Wars, Guild Wars 2, ArenaNet and NCSOFT are trademarks of NCSOFT Corporation.
          </Typography>
        </Container>
      </Box>
      </Box>

      <KeyPanel
        open={accountOpen} onClose={() => setAccountOpen(false)}
        apiKey={apiKey} setApiKey={setApiKey} remember={remember} setRemember={setRemember}
        onSync={connect} syncing={syncing} account={account} error={syncError} cloud={cloud}
      />
      {editingBuild && (
        <EditBuild goal={editingBuild} goals={allGoals} account={account} onClose={() => setEditingBuild(null)}
          onSave={(character, entries, legendaries, removed) => { setEditingBuild(null); createGearGoal(character, entries, legendaries, removed); }} />
      )}
      <ManageGoalsDialog
        open={manage.open} tab={manage.tab} onTab={tab => setManage(m => ({ ...m, tab }))}
        onClose={() => setManage(m => ({ ...m, open: false }))}
        goals={allGoals.filter(g => !g.completedAt)} ctx={ctx} onAdd={addGoal} onPause={setPaused} onRemove={removeGoal}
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
