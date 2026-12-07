// Featured goals: hand-made goals with crafting steps and materials on top of their achievements.
// Recipes come from the Aurora and Vision pages on wiki.guildwars2.com.

// Needed once per legendary trinket: Mystic Tribute, Gift of the Mists, Gift of Energy, Bloodstone Shard
const TRINKET_BASE_MATERIALS = [
  ['Mystic Coin', 'item', 19976, 250],
  ['Mystic Clover', 'item', 19675, 77],
  ['Shard of Glory', 'item', 70820, 250],
  ['Memory of Battle', 'item', 71581, 250],
  ['Cube of Stabilized Dark Energy', 'item', 73137, 1],
  ['Icy Runestone', 'item', 19676, 100],
  ['Pile of Crystalline Dust', 'item', 24277, 250],
  ['Pile of Incandescent Dust', 'item', 24276, 250],
  ['Pile of Luminous Dust', 'item', 24275, 250],
  ['Pile of Radiant Dust', 'item', 24274, 250],
  ['Spirit Shard', 'currency', 23, 200],
];

import { LEGENDARY_GOALS } from './legendaries';
import { MASTERY_GOALS } from './masteries';
import { WARDROBE_GOALS } from './wardrobe';
import { ASCENDED_GOALS, EXPLORATION_GOALS, FISHING_GOALS } from './extras';

export const FEATURED_GOALS = [
  {
    id: 'aurora',
    kind: 'Legendary trinkets',
    name: 'Aurora',
    subtitle: 'Legendary accessory · Living World Season 3',
    itemId: 81908,
    note: 'Start by buying the Sentient Seed (1,000 Unbound Magic) from the Gleam of Sentience. You get the Gleam by forging the 4 converters below together.',
    sections: [
      { title: 'Unlock the Sentient Seed', achievements: [3053, 3129, 3383, 3429] },
      // Each map's Master collection rewards the "<map> Hero" item Aurora: Awakening asks for
      { title: 'Map collections (each gives a Hero item)', achievements: [3500, 3529, 3499, 3491, 3547, 3495] },
      { title: 'Collections', achievements: [3522, 3489] },
    ],
    // [id, name, detail, itemId that proves it's done]
    steps: [
      ['seed', 'Buy the Sentient Seed', '1,000 Unbound Magic from the Gleam of Sentience; unlocks Aurora: Awakening'],
      ['valor', 'Gift of Valor', 'Reward for Aurora: Awakening', 82008],
      ['spark', 'Spark of Sentience', 'Reward for Aurora II: Empowering (needs 21 Xunlai Electrum Ingots)', 81729],
      ['tribute', 'Mystic Tribute', '2 Gifts of Condensed Might + 2 Gifts of Condensed Magic + 77 Mystic Clovers + 250 Mystic Coins'],
      ['mists', 'Gift of the Mists', 'Gift of Glory + Gift of Battle + Gift of War + Cube of Stabilized Dark Energy'],
      ['energy', 'Gift of Energy', '250 of each dust tier (400 crafting)'],
      ['sentience', 'Gift of Sentience', 'Gift of the Mists + 100 Icy Runestones + Gift of Valor + Gift of Energy'],
      ['bloodstone', 'Gift of Bloodstone Magic', '250 Blood Rubies + 250 Jade Shards + 250 Orrian Pearls'],
      ['dragon', 'Gift of Dragon Magic', '250 Petrified Wood + 250 Fresh Winterberries + 250 Fire Orchid Blossoms'],
      ['shard', 'Bloodstone Shard', '200 Spirit Shards'],
      ['draconic', 'Gift of Draconic Mastery', 'Bloodstone Magic + Dragon Magic + Bloodstone Shard + Crystalline Ingot'],
      ['forge', 'Forge Aurora', 'Spark of Sentience + Mystic Tribute + Gift of Sentience + Gift of Draconic Mastery'],
    ],
    // [name, kind, id, need]
    materials: [
      ...TRINKET_BASE_MATERIALS,
      ['Unbound Magic (Sentient Seed)', 'currency', 32, 1000],
      ['Xunlai Electrum Ingot', 'item', 46743, 21],
      ['Blood Ruby', 'item', 79280, 250],
      ['Jade Shard', 'item', 80332, 250],
      ['Orrian Pearl', 'item', 81706, 250],
      ['Petrified Wood', 'item', 79469, 250],
      ['Fresh Winterberry', 'item', 79899, 250],
      ['Fire Orchid Blossom', 'item', 81127, 250],
      ['Crystalline Ingot', 'item', 46683, 1],
    ],
  },
  {
    id: 'vision',
    kind: 'Legendary trinkets',
    name: 'Vision',
    subtitle: 'Legendary accessory · Living World Season 4',
    itemId: 91048,
    note: 'Start by buying the Trance Stone from any Volatile Magic Collector to unlock Vision I. The Istan collection asks for Astral weapons, so expect to need a lot of Kralkatite Ore (about 3,090 for six weapons).',
    sections: [
      { title: 'Map collections', achievements: [4765, 4774, 4760, 4770, 4764, 4757] },
      { title: 'Vision achievements', achievements: [4762, 4771] },
    ],
    steps: [
      ['trance', 'Buy the Trance Stone', 'Any Volatile Magic Collector; unlocks Vision I: Awakening'],
      ['shattered', 'Shattered Gift of Prescience', 'Reward for Vision I: Awakening'],
      ['glimpse', 'Glimpse', 'Reward for Vision II: Farsight', 91035],
      ['tribute', 'Mystic Tribute', '2 Gifts of Condensed Might + 2 Gifts of Condensed Magic + 77 Mystic Clovers + 250 Mystic Coins'],
      ['mists', 'Gift of the Mists', 'Gift of Glory + Gift of Battle + Gift of War + Cube of Stabilized Dark Energy'],
      ['energy', 'Gift of Energy', '250 of each dust tier'],
      ['prescience', 'Gift of Prescience', 'Gift of the Mists + 100 Icy Runestones + Shattered Gift of Prescience + Gift of Energy'],
      ['crystalline', 'Gift of Crystalline Magic', '100 Kralkatite Ore + 100 Difluorite Crystals + 100 Inscribed Shards + Bottle of Elonian Wine'],
      ['ephemeral', 'Gift of Ephemeral Magic', '100 Lumps of Mistonium + 100 Branded Masses + 100 Mistborn Motes + Bottle of Elonian Wine'],
      ['shard', 'Bloodstone Shard', '200 Spirit Shards'],
      ['arid', 'Gift of Arid Mastery', 'Crystalline Magic + Ephemeral Magic + Bloodstone Shard + 100 Funerary Incense'],
      ['forge', 'Forge Vision', 'Glimpse + Mystic Tribute + Gift of Prescience + Gift of Arid Mastery'],
    ],
    materials: [
      ...TRINKET_BASE_MATERIALS,
      ['Kralkatite Ore', 'item', 86069, 100],
      ['Difluorite Crystal', 'item', 86977, 100],
      ['Inscribed Shard', 'item', 87645, 100],
      ['Lump of Mistonium', 'item', 88955, 100],
      ['Branded Mass', 'item', 89537, 100],
      ['Mistborn Mote', 'item', 90783, 100],
      ['Bottle of Elonian Wine', 'item', 19663, 2],
      ['Funerary Incense', 'item', 86093, 100],
    ],
  },

  // Mounts. Unlock chains come from each mount's page on wiki.guildwars2.com; `mountType` is the
  // id /v2/account/mounts/types reports once the account has the mount. The Path of Fire mounts
  // come from the story and a ranch task region; their mastery track is the rest of the goal.
  {
    id: 'raptor',
    kind: 'Mounts',
    name: 'Raptor',
    subtitle: 'Mount · Path of Fire',
    mountType: 'raptor',
    note: 'The first Path of Fire story chapter (The Departure) hands you the raptor. Finishing the Seeker\'s Village task region in the Crystal Oasis opens its mastery track.',
    sections: [],
    steps: [
      ['story', 'Play The Departure (Path of Fire story)', 'Unlocks the raptor'],
      ['ranch', 'Finish the Seeker\'s Village task region', 'Crystal Oasis; opens the Raptor mastery track'],
    ],
    unlocks: [{ kind: 'mastery', id: 14, name: 'Raptor Mount', levels: 4 }],
  },
  {
    id: 'springer',
    kind: 'Mounts',
    name: 'Springer',
    subtitle: 'Mount · Path of Fire',
    mountType: 'springer',
    note: 'Comes with the Path of Fire story chapter Rally to Maiden\'s Veil (Desert Highlands is unlocked by it too). The Highjump Ranch task region opens its mastery track.',
    sections: [],
    steps: [
      ['story', 'Play Rally to Maiden\'s Veil', 'Unlocks the springer'],
      ['ranch', 'Finish the Highjump Ranch task region', 'Desert Highlands; opens the Springer mastery track'],
    ],
    unlocks: [{ kind: 'mastery', id: 17, name: 'Springer Mount', levels: 4 }],
  },
  {
    id: 'skimmer',
    kind: 'Mounts',
    name: 'Skimmer',
    subtitle: 'Mount · Path of Fire',
    mountType: 'skimmer',
    note: 'Comes with the Path of Fire story chapter The Way of the Zephyrites. The Skimmer Ranch task region in the Elon Riverlands opens its mastery track; Skimming the Depths lets it dive underwater.',
    sections: [],
    steps: [
      ['story', 'Play The Way of the Zephyrites', 'Unlocks the skimmer'],
      ['ranch', 'Finish the Skimmer Ranch task region', 'Elon Riverlands; opens the Skimmer mastery track'],
    ],
    unlocks: [{ kind: 'mastery', id: 15, name: 'Skimmer Mount', levels: 5 }],
  },
  {
    id: 'jackal',
    kind: 'Mounts',
    name: 'Jackal',
    subtitle: 'Mount · Path of Fire',
    mountType: 'jackal',
    note: 'Comes with the Path of Fire story chapter Gates of the Desolation. The Sand Jackal Run task region opens its mastery track; Shifting Sands lets it use sand portals.',
    sections: [],
    steps: [
      ['story', 'Play Gates of the Desolation', 'Unlocks the jackal'],
      ['ranch', 'Finish the Sand Jackal Run task region', 'The Desolation; opens the Jackal mastery track'],
    ],
    unlocks: [{ kind: 'mastery', id: 18, name: 'Jackal Mount', levels: 4 }],
  },
  {
    id: 'skiff',
    kind: 'Mounts',
    name: 'Skiff',
    subtitle: 'Boat · End of Dragons',
    note: 'The End of Dragons story hands you the skiff in Seitung Province. The Shinota Shore heart opens Skiff Piloting, whose Fishing Party level lets everyone aboard fish.',
    sections: [],
    steps: [
      ['story', 'Reach Seitung Province in the End of Dragons story', 'Unlocks the skiff'],
      ['heart', 'Finish the Shinota Shore renown heart', 'Seitung Province; opens the Skiff Piloting mastery track'],
    ],
    unlocks: [{ kind: 'mastery', id: 29, name: 'Skiff Piloting', levels: 4 }],
  },
  {
    id: 'griffon',
    kind: 'Mounts',
    name: 'Griffon',
    subtitle: 'Mount · Path of Fire',
    mountType: 'griffon',
    note: 'Starts at Sunspear Sanctuary in the Domain of Vabbi once the Path of Fire story is done. Seeker Kandake at Spearmarshal\'s Lament points the way.',
    sections: [
      { title: 'Unlock collections', achievements: [3736, 3662, 3867] },
    ],
    steps: [
      ['story', 'Finish the Path of Fire story', 'The griffon collections open up afterwards'],
      ['mounts', 'Have the springer, skimmer and jackal', 'The usual route to Sunspear Sanctuary uses all three'],
      ['gold', 'Have 250 gold', 'Spent during the collections'],
    ],
  },
  {
    id: 'roller-beetle',
    kind: 'Mounts',
    name: 'Roller Beetle',
    subtitle: 'Mount · Living World Season 4',
    mountType: 'roller_beetle',
    note: 'Opens during Long Live the Lich (episode 3). Talk to Gorrik before anyone else in the Allied Encampment to start the collections sooner. Collection items don\'t take inventory slots.',
    sections: [
      { title: 'Getting started', achievements: [4271] },
      { title: 'Unlock collections', achievements: [4265, 4205, 4270] },
    ],
    steps: [
      ['story', 'Reach Tactical Triage in Long Live the Lich', 'After finishing Forearmed Is Forewarned'],
      ['zaeim', 'Talk to Spearmarshal Zaeim, then Gorrik', 'Allied Encampment, Domain of Kourna'],
    ],
  },
  {
    id: 'skyscale-ls4',
    kind: 'Mounts',
    name: 'Skyscale (Season 4)',
    subtitle: 'Mount · Living World Season 4 route',
    mountType: 'skyscale',
    note: 'The longer route, but the one Vision needs: it unlocks the Rift Repair mastery. Each new collection unlocks 2 hours after the last, and Skyscale Care takes at least 3 days, so expect 3+ days end to end.',
    sections: [
      { title: 'Getting started', achievements: [4714, 4707, 4719, 4667, 4666, 4712] },
      { title: 'Egg infusions', achievements: [4704, 4694, 4678, 4680, 4746, 4730, 4684, 4711, 4695, 4724, 4736, 4665] },
      { title: 'Raising your skyscale', achievements: [4693, 4671, 4725, 4733, 4675, 4692, 4662, 4710] },
      { title: 'Learning to ride', achievements: [4745, 4709, 4668] },
    ],
    steps: [
      ['legacy', 'Finish Legacy (A Star to Guide Us)', 'Unlocks Sun\'s Refuge'],
      ['descent', 'Finish Descent (War Eternal)', 'Mails Newborn Skyscales to the character that finished it'],
      ['gorrik', 'Talk to Gorrik at Skyscale Eyrie in Dragonfall', 'He hands out each next collection'],
    ],
  },
  {
    id: 'skyscale-soto',
    kind: 'Mounts',
    name: 'Skyscale (Secrets of the Obscure)',
    subtitle: 'Mount · faster Secrets of the Obscure route',
    mountType: 'skyscale',
    note: 'Quicker than the Season 4 route and also gives the Kryptis Skyscale skin collection, but it doesn\'t unlock the Season 4 mastery track that Vision needs.',
    sections: [
      { title: 'Unlock collections', achievements: [6993, 6984, 7134] },
      { title: 'Finish', achievements: [7225] },
    ],
    steps: [
      ['story', 'Finish the Hell Breaks Loose story chapter', 'Lets you ride the skyscale in Secrets of the Obscure maps'],
      ['mastery', 'Unlock the Who Rescues Whom? mastery', 'Needed before Skyscale Trainer Dyanne hands out the collections'],
    ],
  },
  {
    id: 'siege-turtle',
    kind: 'Mounts',
    name: 'Siege Turtle',
    subtitle: 'Mount · End of Dragons',
    mountType: 'turtle',
    note: 'Get a Turtle Egg first, then Rota in Arborstone hands out each collection in turn. Trade the items to Fidget to finish each one.',
    sections: [
      { title: 'Unlock collections', achievements: [6408, 6066, 6099] },
      { title: 'Finish', achievements: [6176] },
    ],
    steps: [
      ['egg', 'Get a Turtle Egg', 'Finish The Battle for the Jade Sea meta in Dragon\'s End, or buy it for 200 Writs of Dragon\'s End'],
      ['rota', 'Talk to Rota in Arborstone', 'Starts Turtle Unlock: Starting Small'],
    ],
  },
  {
    id: 'warclaw',
    kind: 'Mounts',
    name: 'Warclaw',
    subtitle: 'Mount · World vs. World / Janthir Wilds',
    mountType: 'warclaw',
    note: 'With Path of Fire, simply entering a WvW map unlocks the warclaw. Its PvE mastery track comes from the Janthir Wilds story.',
    sections: [
      { title: 'PvE mastery track', achievements: [8223] },
    ],
    steps: [
      ['enter', 'Enter any World vs. World map', 'Needs Path of Fire; unlocks the warclaw for PvE'],
      ['wap', 'Spend 1 World Ability Point on Warclaw Mastery', 'Per character; lets you ride it in WvW'],
    ],
  },
  ...LEGENDARY_GOALS,
  ...MASTERY_GOALS,
  ...WARDROBE_GOALS,
  ...ASCENDED_GOALS,
  ...EXPLORATION_GOALS,
  ...FISHING_GOALS,
];

export const REQUIRED_PERMISSIONS = ['account', 'progression', 'inventories', 'characters', 'wallet', 'unlocks'];
// Optional: only elite specialization goals need it (character training is behind it)
export const OPTIONAL_PERMISSIONS = ['builds'];

export const wikiUrl = name => 'https://wiki.guildwars2.com/index.php?search=' + encodeURIComponent(name);
