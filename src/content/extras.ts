import type { CraftUnlock, Goal } from '@/domain/model';

// Smaller goals: ascended gear, map exploration and fishing.
// Achievement ids are from /v2/achievements/categories (5 = Explorer, 317 = Fishing).

const craft = (discipline: string, why: string, rating = 500): CraftUnlock => ({ kind: 'craft', discipline, rating, why });

export const ASCENDED_GOALS: Goal[] = [
  {
    id: 'ascended-crafting',
    kind: 'Ascended gear',
    name: 'Ascended crafting',
    subtitle: 'Crafting disciplines · ascended gear',
    note: 'Ratings are read from every character on the account (characters permission), so any one character reaching 500 counts. Ascended crafting also needs the daily time-gated materials, such as Deldrimor Steel Ingots and Bolts of Damask.',
    sections: [],
    unlocks: [
      craft('Armorsmith', 'Heavy armor'),
      craft('Leatherworker', 'Medium armor'),
      craft('Tailor', 'Light armor'),
      craft('Weaponsmith', 'Swords, axes, maces, greatswords, hammers, daggers, shields, spears'),
      craft('Huntsman', 'Bows, pistols, rifles, torches, warhorns, harpoon guns'),
      craft('Artificer', 'Staves, scepters, foci, tridents'),
      craft('Jeweler', 'Rings, accessories and amulets'),
    ],
  },
  {
    id: 'ascended-armor',
    kind: 'Ascended gear',
    name: 'Ascended armor set',
    subtitle: 'Ascended gear · six armor pieces',
    note: 'Crafting is the usual route. Raid, strike and fractal chests drop pieces now and then, WvW sells them for Skirmish Claim Tickets, and PvP sells them on the league vendor.',
    sections: [],
    steps: [
      ['helm', 'Helm', 'Crafted at 500, or from WvW, PvP or end-game chests'],
      ['shoulders', 'Shoulders', 'Crafted at 500, or from WvW, PvP or end-game chests'],
      ['coat', 'Coat', 'Crafted at 500, or from WvW, PvP or end-game chests'],
      ['gloves', 'Gloves', 'Crafted at 500, or from WvW, PvP or end-game chests'],
      ['leggings', 'Leggings', 'Crafted at 500, or from WvW, PvP or end-game chests'],
      ['boots', 'Boots', 'Crafted at 500, or from WvW, PvP or end-game chests'],
    ],
  },
  {
    id: 'ascended-weapons',
    kind: 'Ascended gear',
    name: 'Ascended weapons',
    subtitle: 'Ascended gear · weapon sets',
    note: 'Crafted by Weaponsmith, Huntsman or Artificer at 500, bought in WvW for Skirmish Claim Tickets, or dropped from end-game chests.',
    sections: [],
    steps: [
      ['set1', 'First weapon set', 'Main hand and off hand, or one two-hander'],
      ['set2', 'Second weapon set', 'Skip for Engineer and Elementalist'],
      ['aquatic', 'Aquatic weapon', 'Optional, for underwater fights'],
    ],
  },
  {
    id: 'ascended-trinkets',
    kind: 'Ascended gear',
    name: 'Ascended trinkets and back',
    subtitle: 'Ascended gear · six trinket slots',
    note: 'Most come from currencies: Laurels, Fractal Relics, Guild Commendations, WvW Badges of Honor and Living World map currencies all buy them.',
    sections: [],
    steps: [
      ['amulet', 'Amulet', 'Laurels, WvW, or Living World Season 3 and 4 vendors'],
      ['ring1', 'First ring', 'Fractal vendors and chests, or Living World Season 3 maps'],
      ['ring2', 'Second ring', 'Rings are unique by name, so get two different ones'],
      ['acc1', 'First accessory', 'Guild Commendations, WvW, or Living World Season 3 maps'],
      ['acc2', 'Second accessory', 'Accessories are unique by name, so get two different ones'],
      ['back', 'Back item', 'Fractals, WvW, PvP, or crafted'],
    ],
  },
];

// [id, name, expansion label, explorer achievement ids]
const REGIONS: [string, string, string, number[]][] = [
  ['tyria', 'Central Tyria', 'Core game', [101, 12, 100, 102, 103]],
  ['hot', 'Heart of Thorns', 'Heart of Thorns', [2222, 2370, 2378, 2212]],
  ['pof', 'Path of Fire', 'Path of Fire', [3864, 3616, 3623, 3612, 3865]],
  ['eod', 'Cantha', 'End of Dragons', [6077, 6142, 6481, 6248]],
  ['soto', 'Secrets of the Obscure', 'Secrets of the Obscure', [7147, 7054, 8101]],
  ['jw', 'Janthir Wilds', 'Janthir Wilds', [8154, 8283, 8625, 8704]],
  ['voe', 'Visions of Eternity', 'Visions of Eternity', [8885, 8889, 8864, 9002]],
];

export const EXPLORATION_GOALS = REGIONS.map(([id, name, from, achievements]): Goal => ({
  id: `explore-${id}`,
  kind: 'Exploration',
  name: `Explore ${name}`,
  subtitle: `Exploration · ${from}`,
  note: id === 'tyria'
    ? 'Each Explorer achievement lists every named area. Full world completion also needs every heart, waypoint, point of interest, vista and hero challenge in the core maps, and pays out two Gifts of Exploration for legendary weapons.'
    : 'Each Explorer achievement lists every named area of one map.',
  sections: [{ title: 'Explorer achievements', achievements }],
  steps: id === 'tyria'
    ? [['world', 'Reach 100% world completion', 'Rewards Gifts of Exploration (ticks itself while one is in your inventory)', 19677]]
    : undefined,
}));

export const FISHING_GOALS: Goal[] = [
  {
    id: 'fishing',
    kind: 'Fishing',
    name: 'World Class Fisher',
    subtitle: 'Fishing · End of Dragons',
    note: 'Catch every fish of each region\'s collection; World Class Fisher counts the regional collections. The Avid versions repeat for more rewards. Fishing needs End of Dragons; the first Fishing mastery level unlocks it.',
    sections: [
      { title: 'Meta achievement', achievements: [6224] },
      {
        title: 'Regional fishers',
        achievements: [6330, 6068, 6179, 6344, 6363, 6317, 6106, 6471, 6489, 6336, 6342, 6258, 6506, 7114, 8168, 8554, 8900],
      },
      { title: 'Junk and treasure', achievements: [6439, 6505] },
    ],
    unlocks: [
      { kind: 'mastery', id: 31, name: 'Fishing', levels: 5 },
      { kind: 'mastery', id: 29, name: 'Skiff Piloting', levels: 4 },
    ],
  },
];
