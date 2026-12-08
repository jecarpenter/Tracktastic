// Other sites worth having to hand, shown in the header's "Useful sites" menu.

export interface SiteLink { name: string; url: string; about: string }
export interface SiteGroup { name: string; links: SiteLink[] }

export const USEFUL_SITES: SiteGroup[] = [
  {
    name: 'Builds',
    links: [
      { name: 'Snow Crows', url: 'https://snowcrows.com/', about: 'Raid and strike builds' },
      { name: 'GW2Skills editor', url: 'https://en.gw2skills.net/editor/', about: 'Plan and share a build' },
      { name: 'MetaBattle', url: 'https://metabattle.com/wiki/MetaBattle_Wiki', about: 'Builds for every game mode' },
    ],
  },
  {
    name: 'Wiki',
    links: [
      { name: 'Guild Wars 2 Wiki', url: 'https://wiki.guildwars2.com/wiki/Main_Page', about: 'The official wiki' },
      { name: 'Event timers', url: 'https://wiki.guildwars2.com/wiki/Event_timers', about: 'World bosses and metas' },
    ],
  },
  {
    name: 'Maps',
    links: [
      { name: 'Interactive map', url: 'https://maps.gw2.io/tyria#-260,365,3', about: 'All of Tyria, with points of interest' },
    ],
  },
  {
    name: 'Crafting',
    links: [
      { name: 'GW2Crafts', url: 'https://gw2crafts.net/', about: 'Crafting leveling guides' },
      { name: 'GW2Efficiency', url: 'https://gw2efficiency.com/', about: 'Crafting, account value and more' },
    ],
  },
];
