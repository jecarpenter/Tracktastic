import { Fragment, useState, type MouseEvent } from 'react';
import {
  Collapse, IconButton, List, ListItemButton, ListItemText, ListSubheader, Menu, MenuItem, Paper, Tooltip,
} from '@mui/material';
import LinksIcon from '@mui/icons-material/AppsOutlined';
import OpenIcon from '@mui/icons-material/OpenInNew';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { USEFUL_SITES } from '@/content/links';
import { useStoredState } from '../hooks/useStoredState';

const groupLabel = { fontSize: 12, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: 'text.secondary' } as const;

/** On wide screens: other GW2 sites, grouped, under the page links. Each opens in a new tab. */
export function SitesPanel() {
  const [open, setOpen] = useStoredState('sitesOpen', true);
  return (
    <Paper component="nav" aria-label="Useful sites" sx={{ overflow: 'hidden' }}>
      <ListItemButton onClick={() => setOpen(!open)} aria-expanded={open} sx={{ py: 1 }}>
        <LinksIcon fontSize="small" sx={{ mr: 1.5, color: 'primary.main' }} />
        <ListItemText primary="Useful sites" slotProps={{ primary: { sx: { fontWeight: 600 } } }} sx={{ my: 0 }} />
        <ExpandMoreIcon fontSize="small" sx={{ color: 'text.secondary', transition: 'transform .2s', transform: open ? 'none' : 'rotate(-90deg)' }} />
      </ListItemButton>
      <Collapse in={open}>
        <List dense disablePadding sx={{ borderTop: 1, borderColor: 'divider', pb: 0.5 }}>
          {USEFUL_SITES.map(group => (
            <Fragment key={group.name}>
              <ListSubheader disableSticky sx={{ ...groupLabel, lineHeight: '28px', mt: 0.5, bgcolor: 'transparent' }}>{group.name}</ListSubheader>
              {group.links.map(link => (
                <Tooltip key={link.url} title={link.about} placement="right">
                  <ListItemButton component="a" href={link.url} target="_blank" rel="noopener noreferrer" sx={{ py: 0.25 }}>
                    <ListItemText primary={link.name} sx={{ my: 0.25 }} />
                    <OpenIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                  </ListItemButton>
                </Tooltip>
              ))}
            </Fragment>
          ))}
        </List>
      </Collapse>
    </Paper>
  );
}

/** On phones, where the side column is hidden: the same sites as a header menu. */
export function SitesMenu() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <Tooltip title="Useful sites">
        <IconButton aria-label="Useful sites" onClick={(e: MouseEvent<HTMLElement>) => setAnchor(e.currentTarget)}
          aria-haspopup aria-expanded={!!anchor} aria-controls={anchor ? 'useful-sites' : undefined}
          sx={{ display: { xs: 'inline-flex', md: 'none' } }}>
          <LinksIcon />
        </IconButton>
      </Tooltip>
      <Menu id="useful-sites" anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}
        slotProps={{ paper: { sx: { minWidth: 260 } } }}>
        {USEFUL_SITES.map(group => (
          <Fragment key={group.name}>
            <ListSubheader sx={{ lineHeight: '32px', bgcolor: 'transparent', color: 'primary.main', fontWeight: 700 }}>{group.name}</ListSubheader>
            {group.links.map(link => (
              <MenuItem key={link.url} component="a" href={link.url} target="_blank" rel="noopener noreferrer"
                onClick={() => setAnchor(null)} sx={{ gap: 2 }}>
                <ListItemText primary={link.name} secondary={link.about} />
                <OpenIcon fontSize="small" sx={{ color: 'text.secondary' }} />
              </MenuItem>
            ))}
          </Fragment>
        ))}
      </Menu>
    </>
  );
}
