import { useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton,
  InputAdornment, Link, Stack, TextField, Typography,
} from '@mui/material';
import SyncIcon from '@mui/icons-material/Sync';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import type { AccountSnapshot } from '@/domain/model';
import { OPTIONAL_PERMISSIONS, REQUIRED_PERMISSIONS } from '@/content/permissions';
import type { useCloudSync } from '../../hooks/useCloudSync';

type CloudSyncState = ReturnType<typeof useCloudSync>;

/** The switch for saving goals and ticks to the account, with how the last sync went. */
function CloudSection({ cloud, account }: { cloud: CloudSyncState; account: AccountSnapshot | null }) {
  const [confirm, setConfirm] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const { status } = cloud;
  const line = !cloud.enabled ? 'Off: goals and ticks stay in this browser only.'
    : !account ? 'Starts once your account is synced.'
    : !account.accountId ? 'Unavailable: the GW2 API did not return the account id.'
    : status.state === 'syncing' ? 'Saving…'
    : status.state === 'synced' ? `Saved to your account at ${new Date(status.at).toLocaleTimeString()}.`
    : status.state === 'error' ? `Couldn't sync: ${status.message}`
    : 'Waiting…';
  const remove = async () => {
    setDeleteError('');
    try { await cloud.deleteRemote(); setConfirm(false); } catch (err) { setDeleteError((err as Error).message); }
  };
  return (
    <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
      <FormControlLabel
        control={<Checkbox size="small" checked={cloud.enabled} onChange={e => cloud.setEnabled(e.target.checked)} />}
        label={<Typography variant="body2" sx={{ fontWeight: 600 }}>Save my goals and ticks to my account</Typography>}
      />
      <Typography variant="body2" color="text.secondary" sx={{ ml: 4 }}>
        They then follow your GW2 account to any browser you connect. Tracktastic's sync service stores them under your
        account and only ever sees a short-lived token that can read your account name, never your API key.
      </Typography>
      <Typography variant="body2" sx={{ ml: 4, mt: 0.75 }} color={cloud.enabled && status.state === 'error' ? 'error' : 'text.secondary'}>
        {line}
      </Typography>
      {cloud.enabled && account?.accountId && (
        <Box sx={{ ml: 4, mt: 0.5 }}>
          {confirm ? (
            <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography variant="body2">Delete the copy saved to your account? This browser keeps its own.</Typography>
              <Button size="small" color="error" onClick={remove}>Delete</Button>
              <Button size="small" onClick={() => setConfirm(false)}>Cancel</Button>
            </Stack>
          ) : (
            <Button size="small" color="inherit" onClick={() => setConfirm(true)} sx={{ px: 0.5, color: 'text.secondary' }}>
              Delete saved copy
            </Button>
          )}
          {deleteError && <Typography variant="body2" color="error">{deleteError}</Typography>}
        </Box>
      )}
    </Box>
  );
}

/** Account dialog: API key, remember toggle and the last sync result. */
interface Props {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  setApiKey: (key: string) => void;
  remember: boolean;
  setRemember: (remember: boolean) => void;
  onSync: () => void;
  syncing: boolean;
  account: AccountSnapshot | null;
  error: string;
  cloud: CloudSyncState;
}

export default function KeyPanel({ open, onClose, apiKey, setApiKey, remember, setRemember, onSync, syncing, account, error, cloud }: Props) {
  const [show, setShow] = useState(false);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Your Guild Wars 2 account</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Create a key at{' '}
          <Link href="https://account.arena.net/applications" target="_blank" rel="noopener">account.arena.net/applications</Link>{' '}
          with <b>{REQUIRED_PERMISSIONS.join(', ')}</b>, plus <b>{OPTIONAL_PERMISSIONS.join(', ')}</b> if you track elite
          specializations. It is only ever sent to api.guildwars2.com.
        </Typography>
        <TextField
          fullWidth size="small" label="GW2 API key" autoComplete="off" autoFocus
          type={show ? 'text' : 'password'}
          value={apiKey} onChange={e => setApiKey(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') onSync(); }}
          slotProps={{
            htmlInput: { spellCheck: false, style: { fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 13 } },
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton size="small" edge="end" aria-label={show ? 'Hide key' : 'Show key'} onClick={() => setShow(s => !s)}>
                    {show ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
        <FormControlLabel
          sx={{ mt: 1 }}
          control={<Checkbox size="small" checked={remember} onChange={e => setRemember(e.target.checked)} />}
          label={<Typography variant="body2">Remember key on this computer</Typography>}
        />
        {error && <Alert severity="error" sx={{ mt: 1 }}>Sync failed: {error}</Alert>}
        {!error && account && (
          <Alert severity={account.missing.length ? 'warning' : 'success'} sx={{ mt: 1 }}>
            Synced <b>{account.name || 'key'}</b> at {account.syncedAt.toLocaleTimeString()}.
            {account.missing.length > 0 && <> Missing permissions: <b>{account.missing.join(', ')}</b>, so some data is unavailable.</>}
          </Alert>
        )}
        {!error && !account && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            No key yet: you can still tick things off by hand.
          </Typography>
        )}
        {cloud.available && <CloudSection cloud={cloud} account={account} />}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Close</Button>
        <Stack direction="row">
          <Button variant="contained" onClick={onSync} loading={syncing} loadingPosition="start" startIcon={<SyncIcon />}>
            Sync from API
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
