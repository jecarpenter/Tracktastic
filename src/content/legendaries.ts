import type { Goal, Step } from '@/domain/model';

// Legendary goals built from the GW2 API's legendary achievement categories. Achievement ids come
// from /v2/achievements/categories (114 weapons, 118 backs, 125 armor, 173 trinkets, 441, 453) and
// item ids from /v2/legendaryarmory, so owning the legendary shows up as Owned.

const WEAPON_LABEL: Record<string, string> = { LongBow: 'longbow', ShortBow: 'short bow', Harpoon: 'spear', Speargun: 'harpoon gun' };
const weaponLabel = (t: string) => WEAPON_LABEL[t] || t.toLowerCase();

// [name, itemId, weapon type, [precursor collection I, II, III], crafting achievement]
const GEN1: [string, number, string, number[], number][] = [
  ['Bolt', 30699, 'Sword', [2355, 2356, 2480], 7233],
  ['Frostfang', 30684, 'Axe', [2478, 2606, 2393], 6980],
  ['Howler', 30702, 'Warhorn', [2270, 2588, 2260], 7189],
  ['Incinerator', 30687, 'Dagger', [2564, 2458, 2502], 7056],
  ["Kamohoali'i Kotaki", 30691, 'Harpoon', [2642, 2306, 2535], 7149],
  ['Kraitkin', 30701, 'Trident', [2483, 2522, 2296], 7198],
  ['Kudzu', 30685, 'LongBow', [2193, 2311, 2383], 7186],
  ['Meteorlogicus', 30695, 'Scepter', [2441, 2391, 2449], 7190],
  ['Quip', 30693, 'Pistol', [2389, 2498, 2524], 7161],
  ['Rodgort', 30700, 'Torch', [2180, 2596, 2388], 7071],
  ['Sunrise', 30703, 'Greatsword', [2253, 2278, 2630], 7084],
  ['The Bifrost', 30698, 'Staff', [2530, 2500, 2187], 7101],
  ['The Dreamer', 30686, 'ShortBow', [2481, 2610, 2428], 7063],
  ['The Flameseeker Prophecies', 30696, 'Shield', [2479, 2390, 2536], 7069],
  ['The Juggernaut', 30690, 'Hammer', [2438, 2241, 2468], 7113],
  ['The Minstrel', 30688, 'Focus', [2313, 2213, 2242], 7174],
  ['The Moot', 30692, 'Mace', [2177, 2291, 2374], 6967],
  ['The Predator', 30694, 'Rifle', [2534, 2503, 2280], 6968],
  ['Twilight', 30704, 'Greatsword', [2420, 2184, 2183], 7183],
  ['Frenzy', 30697, 'Speargun', [2637, 2232, 2409], 7226],
];

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const gen1Goals = GEN1.map(([name, itemId, type, collections, craft]): Goal => ({
  id: 'leg-' + slug(name),
  kind: 'Legendary weapons',
  name,
  subtitle: `Legendary ${weaponLabel(type)} · Gen 1`,
  itemId,
  note: 'The three collections craft the precursor (you can also buy it on the Trading Post). The last achievement lists every gift and material the Mystic Forge needs.',
  sections: [
    { title: 'Precursor collections', achievements: collections },
    { title: 'Forging', achievements: [craft] },
  ],
}));

// Legendaries the API has no collections for. Recipes come from wiki.guildwars2.com (the API
// doesn't list Mystic Forge recipes); every step names the item that proves it's done.
const TRIBUTE: Step = ['tribute', 'Mystic Tribute', '2 Gifts of Condensed Magic + 2 Gifts of Condensed Might + 77 Mystic Clovers + 250 Mystic Coins', 71820];
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

// [name, itemId, weapon type, precursor, precursorId, discipline, precursor parts, gift, giftId, base gift]
const GEN2: [string, number, string, string, number, string, string, string, number, string][] = [
  ['Eureka', 79562, 'Mace', 'Endeavor', 79570, 'weaponsmith', 'Shard of Endeavor + Small Spiritwood Haft + Deldrimor Steel Mace Head', 'Gift of Eureka', 79419, 'Gift of Metal'],
  ['The Shining Blade', 81957, 'Sword', 'Save the Queen', 81812, 'weaponsmith', 'Shard of the Crown + Deldrimor Steel Sword Hilt + Deldrimor Steel Sword Blade', 'Gift of the Blade', 82003, 'Gift of Metal'],
  ['Xiuquatl', 88576, 'Scepter', 'Tlehco', 88851, 'artificer', 'Shard of Tlehco + Spiritwood Scepter Core + Spiritwood Scepter Rod', 'Gift of Xiuquatl', 88500, 'Gift of Energy'],
  ['Exordium', 90551, 'Greatsword', 'Exitare', 90883, 'weaponsmith', 'Shard of Exitare + Deldrimor Steel Greatsword Hilt + Deldrimor Steel Greatsword Blade', 'Gift of Exordium', 90893, 'Gift of Metal'],
  ['Pharus', 89854, 'LongBow', 'Spero', 89886, 'huntsman', 'Shard of Spero + Spiritwood Longbow Stave + Elonian String', 'Gift of Pharus', 89445, 'Gift of Wood'],
  ['Flames of War', 81206, 'Torch', 'Liturgy', 81022, 'huntsman', 'Shard of Liturgy + Deldrimor Steel Torch Head + Spiritwood Torch Handle', 'Gift of Balthazar', 81144, 'Gift of Wood'],
  ['Claw of the Khan-Ur', 87109, 'Dagger', 'Claw of Resolution', 87037, 'weaponsmith', 'Shard of Resolution + Deldrimor Steel Dagger Hilt + Deldrimor Steel Dagger Blade', 'Gift of the Four Legions', 87115, 'Gift of Metal'],
  ['The Binding of Ipos', 86098, 'Focus', 'Ars Goetia', 86097, 'artificer', 'Shard of the Dark Arts + Spiritwood Focus Casing + Spiritwood Focus Core', 'Gift of Ipos', 85744, 'Gift of Energy'],
  ['Verdarach', 87687, 'Warhorn', 'Call of the Void', 87764, 'huntsman', 'Shard of Call of the Void + Deldrimor Steel Horn + Deldrimor Steel Warhorn Mouthpiece', 'Gift of Verdarach', 88060, 'Gift of Wood'],
  ['Sharur', 81839, 'Hammer', 'Might of Arah', 81634, 'weaponsmith', 'Shard of Arah + Deldrimor Steel Hammer Head + Large Spiritwood Haft', 'Gift of Arah', 81684, 'Gift of Metal'],
  ['The HMS Divinity', 80488, 'Rifle', "Man o' War", 80135, 'huntsman', "Shard o' War + Deldrimor Steel Rifle Barrel + Spiritwood Rifle Stock", 'Gift of Divinity', 80650, 'Gift of Wood'],
  ['Shooshadoo', 79802, 'Shield', 'Friendship', 79836, 'weaponsmith', 'Shard of Friendship + Deldrimor Steel Shield Backing + Deldrimor Steel Shield Boss', 'Gift of Shooshadoo', 79839, 'Gift of Metal'],
];

const gen2Goals = GEN2.map(([name, itemId, type, prec, precId, disc, parts, gift, giftId, base]): Goal => {
  const shard = parts.split(' + ')[0];
  return {
    id: 'leg-' + slug(name),
    kind: 'Legendary weapons',
    name,
    subtitle: `Legendary ${weaponLabel(type)} · Gen 2`,
    itemId,
    sections: [],
    note: `Grandmaster Craftsman Hobbs sells the precursor recipes, which you learn in order. Shards of ${shard.replace(/^Shard of /, '')} go into both the precursor and the gift, so make 200.`,
    steps: [
      ['precursor', `Craft ${prec}`, `100 ${shard}s + ${parts.split(' + ').slice(1).join(' + ')} + Visionary Inscription (${capital(disc)} 500)`, precId],
      ['gift', gift, `${base} + Gift of the Mists + 100 ${shard}s + 100 Mystic Runestones`, giftId],
      TRIBUTE,
      ['mastery', 'Gift of Maguuma Mastery', 'Gift of Maguuma + Gift of Insights + Bloodstone Shard + 250 Crystalline Ingots (Gift of Desert Mastery works instead)', 73239],
      ['forge', `Forge ${name}`, `Mystic Forge: ${prec} + ${gift} + Mystic Tribute + Gift of Maguuma Mastery`],
    ],
  };
});

// [name, itemId, weapon type, gift, giftId, poem, precursor, precursorId, discipline, precursor parts]
const GEN3: [string, number, string, string, number, string, string, number, string, string][] = [
  ["Aurene's Tail", 95612, 'Mace', "Gift of Aurene's Tail", 95846, 'Poem on Maces', "Dragon's Tail", 96827, 'Weaponsmith', 'Fortified Precursor Mace Head + Small Fortified Precursor Haft'],
  ["Aurene's Breath", 97099, 'Torch', "Gift of Aurene's Breath", 95922, 'Poem on Torches', "Dragon's Breath", 96925, 'Huntsman', 'Fortified Precursor Torch Head + Fortified Precursor Torch Handle'],
  ["Aurene's Wing", 97077, 'ShortBow', "Gift of Aurene's Wing", 96015, 'Poem on Short Bows', "Dragon's Wing", 96330, 'Huntsman', 'Fortified Precursor Short Bow Stave + Fortified Precursor String'],
  ["Aurene's Wisdom", 96221, 'Scepter', "Gift of Aurene's Wisdom", 97552, 'Poem on Scepters', "Dragon's Wisdom", 96193, 'Artificer', 'Fortified Precursor Scepter Core + Fortified Precursor Scepter Rod'],
  ["Aurene's Scale", 96028, 'Shield', "Gift of Aurene's Scale", 96073, 'Poem on Shields', "Dragon's Scale", 97691, 'Weaponsmith', 'Fortified Precursor Shield Boss + Fortified Precursor Shield Backing'],
  ["Aurene's Persuasion", 97377, 'Rifle', "Gift of Aurene's Persuasion", 97412, 'Poem on Rifles', "Dragon's Persuasion", 97267, 'Huntsman', 'Fortified Precursor Rifle Barrel + Fortified Precursor Rifle Stock'],
  ["Aurene's Insight", 96652, 'Staff', "Gift of Aurene's Insight", 97281, 'Poem on Staves', "Dragon's Insight", 95814, 'Artificer', 'Fortified Precursor Staff Head + Fortified Precursor Staff Shaft'],
  ["Aurene's Flight", 97590, 'LongBow', "Gift of Aurene's Flight", 95777, 'Poem on Longbows', "Dragon's Flight", 95834, 'Huntsman', 'Fortified Precursor Longbow Stave + Fortified Precursor String'],
  ["Aurene's Claw", 96203, 'Dagger', "Gift of Aurene's Claw", 97066, 'Poem on Daggers', "Dragon's Claw", 95967, 'Weaponsmith', 'Fortified Precursor Dagger Blade + Fortified Precursor Dagger Hilt'],
  ["Aurene's Voice", 97783, 'Warhorn', "Gift of Aurene's Horn", 96354, 'Poem on Warhorns', "Dragon's Voice", 97513, 'Huntsman', 'Fortified Precursor Horn + Fortified Precursor Warhorn Mouthpiece'],
  ["Aurene's Fang", 95675, 'Sword', "Gift of Aurene's Fang", 96790, 'Poem on Swords', "Dragon's Fang", 95994, 'Weaponsmith', 'Fortified Precursor Sword Blade + Fortified Precursor Sword Hilt'],
  ["Aurene's Bite", 96356, 'Greatsword', "Gift of Aurene's Bite", 97027, 'Poem on Greatswords', "Dragon's Bite", 96357, 'Weaponsmith', 'Fortified Precursor Greatsword Blade + Fortified Precursor Greatsword Hilt'],
  ["Aurene's Weight", 95684, 'Hammer', "Gift of Aurene's Weight", 96161, 'Poem on Hammers', "Dragon's Weight", 95920, 'Weaponsmith', 'Fortified Precursor Hammer Head + Large Fortified Precursor Haft'],
  ["Aurene's Argument", 95808, 'Pistol', "Gift of Aurene's Argument", 96493, 'Poem on Pistols', "Dragon's Argument", 96915, 'Huntsman', 'Fortified Precursor Pistol Barrel + Fortified Precursor Pistol Frame'],
  ["Aurene's Rending", 96937, 'Axe', "Gift of Aurene's Rending", 97804, 'Poem on Axes', "Dragon's Rending", 97449, 'Weaponsmith', 'Fortified Precursor Axe Head + Small Fortified Precursor Haft'],
  ["Aurene's Gaze", 97165, 'Focus', "Gift of Aurene's Gaze", 97088, 'Poem on Foci', "Dragon's Gaze", 96303, 'Artificer', 'Fortified Precursor Focus Core + Fortified Precursor Focus Casing'],
];

const gen3Goals = GEN3.map(([name, itemId, type, gift, giftId, poem, prec, precId, disc, parts]): Goal => ({
  id: 'leg-' + slug(name),
  kind: 'Legendary weapons',
  name,
  subtitle: `Legendary ${weaponLabel(type)} · Gen 3 (End of Dragons)`,
  itemId,
  sections: [],
  note: `The precursor recipe is the Sheaf of Recipes: ${prec}. After forging, Leivas can unlock the elder dragon looks (The Legendary Facets of Aurene).`,
  steps: [
    ['gift', gift, `${poem} + 100 Mystic Runestones + Gift of Research + Gift of the Mists`, giftId],
    ['precursor', `Craft ${prec}`, `${parts} + Transcendent Crystal + 100 Memories of Aurene (${disc} 500)`, precId],
    ['mastery', 'Gift of Jade Mastery', 'Gift of the Dragon Empire + Bloodstone Shard + Gift of Cantha + 100 Antique Summoning Stones', 96033],
    ['tribute', 'Draconic Tribute', 'Gift of Condensed Might + Gift of Condensed Magic + 38 Mystic Clovers + 5 Amalgamated Draconic Lodestones', 96137],
    ['forge', `Forge ${name}`, `Mystic Forge: ${gift} + ${prec} + Gift of Jade Mastery + Draconic Tribute`],
  ],
}));

const recipeGoals: Goal[] = [
  {
    id: 'leg-ancora', kind: 'Legendary weapons', name: 'Ancora Pax and Ancora Bellum',
    subtitle: 'Legendary staff and spear · Visions of Eternity', itemId: 105653,
    note: 'Forging the Aetheric Anchor gives both weapons. Its four gifts are sold by renown heart vendors, not forged.',
    sections: [],
    steps: [
      ['survivors', 'Gift of the Survivors', 'Sold by Castaway Agnes', 106712],
      ['people', 'Gift of the People', 'Sold by a renown heart vendor', 105804],
      ['insight', 'Gift of Insight', 'Sold by a renown heart vendor', 105875],
      ['elders', 'Gift of the Elders', 'Sold by a renown heart vendor', 106632],
      ['anchor', 'Forge the Aetheric Anchor', 'Mystic Forge: the four gifts above; open it for both weapons', 105497],
    ],
  },
  {
    id: 'leg-conflux', kind: 'Legendary trinkets', name: 'Conflux', subtitle: 'Legendary ring · World vs. World', itemId: 93105,
    note: 'The wiki also lists a second route through a Slumbering Conflux.',
    sections: [],
    steps: [
      ['world', 'Gift of the World', 'War Commendation + Gift of the Mists + Gift of War Dedication + 100 Icy Runestones', 93190],
      ['band', 'Mist Band (Infused)', 'See the wiki for where to get it', 80058],
      TRIBUTE,
      ['conquering', 'Gift of Conquering', 'Legendary Spike + 4 Gifts of Battle + 250 Memories of Battle + 2 Vision Crystals', 81371],
      ['forge', 'Forge Conflux', 'Mystic Forge: Gift of the World + Mist Band (Infused) + Mystic Tribute + Gift of Conquering'],
    ],
  },
  {
    id: 'leg-transcendence', kind: 'Legendary trinkets', name: 'Transcendence', subtitle: 'Legendary amulet · PvP', itemId: 92991,
    note: 'Needs Heart of Thorns. The wiki also lists a second route through a Slumbering Transcendence.',
    sections: [],
    steps: [
      ['champion', 'Gift of the Champion', 'Salt-Forged Mist Diamond + Gift of the Mists + Gift of Competitive Dedication + Tome of the Mists', 93036],
      ['pendant', 'Mist Pendant', 'See the wiki for where to get it', 79980],
      TRIBUTE,
      ['skirmishing', 'Gift of Skirmishing', '2 Vision Crystals + 250 Shards of Glory + 5 Certificates of Support + Perfect Mist Core', 77485],
      ['forge', 'Forge Transcendence', 'Mystic Forge: Gift of the Champion + Mist Pendant + Mystic Tribute + Gift of Skirmishing'],
    ],
  },
  {
    id: 'leg-prismatic-regalia', kind: 'Legendary trinkets', name: "Prismatic Champion's Regalia", subtitle: 'Legendary amulet · Living World Return', itemId: 95380,
    note: 'Reward for the Seasons of the Dragons meta achievement. Every episode of Living World Seasons 2, 3, 4 and The Icebrood Saga has to be unlocked.',
    sections: [{ title: 'Meta achievement', achievements: [5790] }],
  },
  {
    id: 'leg-stella-radians', kind: 'Legendary trinkets', name: 'Stella Radians', subtitle: 'Legendary accessory · Visions of Eternity', itemId: 109070,
    note: 'Non-unique, so you can store two in the Legendary Armory.',
    sections: [],
    steps: [
      TRIBUTE,
      ['galdra', 'Gift of Galdra', 'See the wiki for where to get it', 109469],
      ['shadowstones', 'Gift of Shadowstones', 'See the wiki for where to get it', 109161],
      ['vial', 'Vial of Liquid Shadowstone', 'See the wiki for where to get it', 109391],
      ['forge', 'Forge Stella Radians', 'Mystic Forge: Mystic Tribute + Gift of Galdra + Gift of Shadowstones + Vial of Liquid Shadowstone'],
    ],
  },
  {
    id: 'leg-endless-summer', kind: 'Legendary trinkets', name: 'Endless Summer', subtitle: 'Legendary ring · Visions of Eternity', itemId: 107022,
    note: 'Non-unique, so you can store two in the Legendary Armory.',
    sections: [],
    steps: [
      ['rays', 'Gift of Rays', 'Gift of the Sun + Gift of the Beach + Gift of Infused Gems + 10 Purified Rift Essence', 107040],
      ['survivors', 'Gift of the Survivors', 'Sold by Castaway Agnes', 106712],
      ['people', 'Gift of the People', 'Sold by a renown heart vendor', 105804],
      ['hylek', 'Gift of the Hylek', 'See the wiki for where to get it', 106986],
      ['forge', 'Forge Endless Summer', 'Mystic Forge: Gift of Rays + Gift of the Survivors + Gift of the People + Gift of the Hylek'],
    ],
  },
  {
    id: 'leg-strife-unending', kind: 'Legendary trinkets', name: 'Strife Unending', subtitle: 'Legendary accessory · World vs. World', itemId: 109012,
    note: 'Bought from Dugan in any WvW spawn once Mists Research: Strife Unending is done (it grants Gifts of the Warclaw). Limit 2 per account.',
    sections: [{ title: 'Mists Research', achievements: [6933, 9244] }],
    steps: [
      ['warclaw', 'Gift of the Warclaw', 'Reward for Mists Research: Strife Unending', 109363],
      ['warrior', 'Gift of the Mist Warrior', '500 Testimonies of Castoran Heroics + 50 Grandmaster Mark Shards + 25 Piles of Recycled Siege Equipment + 3 Gifts of War Prosperity', 109686],
      ['buy', 'Buy Strife Unending from Dugan', 'WvW spawn area of any team'],
    ],
  },
  {
    id: 'leg-warbringer', kind: 'Legendary backs', name: 'Warbringer', subtitle: 'Legendary back item · World vs. World', itemId: 81462,
    note: 'Also unlocks a glider skin. Doesn\'t need an expansion.',
    sections: [],
    steps: [
      ['warcry', 'Warcry (precursor)', "Recruit's + Soldier's + General's + Commander's Wings of War", 81467],
      ['warfare', 'Gift of Warfare', 'Mystic Essences of Strategy, Animosity, Carnage and Annihilation', 81478],
      ['fortune', 'Gift of Fortune', '77 Mystic Clovers + 250 Globs of Ectoplasm + Gift of Magic + Gift of Might', 19626],
      ['conquering', 'Gift of Conquering', 'Legendary Spike + 4 Gifts of Battle + 250 Memories of Battle + 2 Vision Crystals', 81371],
      ['forge', 'Forge Warbringer', 'Mystic Forge: Warcry + Gift of Warfare + Gift of Fortune + Gift of Conquering'],
    ],
  },
  {
    id: 'leg-ascension', kind: 'Legendary backs', name: 'The Ascension', subtitle: 'Legendary back item · PvP', itemId: 77474,
    note: 'Also unlocks a glider skin. The four Path of the Ascension achievements give the pieces for the Gift of the Competitor.',
    sections: [{ title: 'Path of the Ascension', achievements: [2738, 2752, 2725, 2715] }],
    steps: [
      ['wings', 'Wings of Ascension (precursor)', "Recruit's + Veteran's + Champion's + Elite's Wings of Glory", 77536],
      ['competitor', 'Gift of the Competitor', 'The Thrill of Battle + Tapestry of Sacrifice + Monument of Legends + Hymn of Glory', 77509],
      ['skirmishing', 'Gift of Skirmishing', '2 Vision Crystals + 250 Shards of Glory + 5 Certificates of Support + Perfect Mist Core', 77485],
      ['fortune', 'Gift of Fortune', '77 Mystic Clovers + 250 Globs of Ectoplasm + Gift of Magic + Gift of Might', 19626],
      ['forge', 'Forge The Ascension', 'Mystic Forge: Wings of Ascension + Gift of the Competitor + Gift of Skirmishing + Gift of Fortune'],
    ],
  },
];

export const LEGENDARY_GOALS: Goal[] = [
  ...gen1Goals,
  ...gen2Goals,
  ...gen3Goals,
  ...recipeGoals,
  {
    id: 'leg-eternity',
    kind: 'Legendary weapons',
    name: 'Eternity',
    subtitle: 'Legendary greatsword · Gen 1',
    itemId: 30689,
    note: 'Forged from Sunrise and Twilight together, so add those two goals as well.',
    sections: [{ title: 'Forging', achievements: [7250] }],
  },

  // Gen 2 (Heart of Thorns) weapons whose precursors come from collections
  ...([
    ['HOPE', 72713, 'Pistol', [2450, 2354, 2556, 2250]],
    ['Astralaria', 76158, 'Axe', [2571, 2447, 2433, 2268]],
    ['Nevermore', 71383, 'Staff', [2528, 2288, 2336, 2550]],
  ] as [string, number, string, number[]][]).map(([name, itemId, type, ids]): Goal => ({
    id: 'leg-' + slug(name),
    kind: 'Legendary weapons',
    name,
    subtitle: `Legendary ${weaponLabel(type)} · Gen 2`,
    itemId,
    note: 'The four collections in order take you from the precursor to the finished legendary.',
    sections: [{ title: 'Collections', achievements: ids }],
  })),
  {
    id: 'leg-chuka-and-champawat',
    kind: 'Legendary weapons',
    name: 'Chuka and Champawat',
    subtitle: 'Legendary short bow · Gen 2',
    itemId: 78556,
    note: 'Four tiers of collections; each tier needs the one before it.',
    sections: [
      { title: 'Tier I', achievements: [2920, 2990] },
      { title: 'Tier II', achievements: [2921] },
      { title: 'Tier III', achievements: [2946, 2951] },
      { title: 'Tier IV', achievements: [2913, 2933, 2943, 2974] },
    ],
  },

  // Janthir Wilds and Visions of Eternity
  {
    id: 'leg-klobjarne-geirr',
    kind: 'Legendary weapons',
    name: 'Klobjarne Geirr',
    subtitle: 'Legendary land spear · Janthir Wilds',
    itemId: 103815,
    sections: [
      { title: 'Gifts and components', achievements: [8278] },
      { title: 'Journey', achievements: [8444, 8442, 8449, 8505] },
      { title: 'Forging', achievements: [8447] },
    ],
  },
  {
    id: 'leg-wages-of-stars',
    kind: 'Legendary weapons',
    name: 'Wages of Stars',
    subtitle: 'Legendary sword · Visions of Eternity',
    itemId: 110020,
    sections: [{ title: 'Gifts and components', achievements: [9416] }],
  },

  // Trinkets, relic and backs
  {
    id: 'leg-coalescence',
    kind: 'Legendary trinkets',
    name: 'Coalescence',
    subtitle: 'Legendary ring · Raids',
    itemId: 91234,
    note: 'Each collection needs the one before it. Most of the items drop from raid encounters.',
    sections: [{ title: 'Collections', achievements: [4035, 4412, 4805] }],
  },
  {
    id: 'leg-relic',
    kind: 'Legendary trinkets',
    name: 'Legendary Relic',
    subtitle: 'Legendary relic · Secrets of the Obscure',
    itemId: 101582,
    note: 'Lyhr in the Wizard\'s Tower crafts it once you have every component.',
    sections: [{ title: 'Components', achievements: [7829, 7792] }],
  },
  {
    id: 'leg-ad-infinitum',
    kind: 'Legendary backs',
    name: 'Ad Infinitum',
    subtitle: 'Legendary back item · Fractals',
    itemId: 74155,
    note: 'Three collections build the precursor; the last achievement covers forging it.',
    sections: [
      { title: 'Collections', achievements: [2351, 2557, 2368] },
      { title: 'Forging', achievements: [2295] },
    ],
  },
  {
    id: 'leg-orrax-manifested',
    kind: 'Legendary backs',
    name: 'Orrax Manifested',
    subtitle: 'Legendary back item and glider · Janthir Wilds',
    itemId: 104857,
    sections: [
      { title: 'Unknown Nightmares', achievements: [8723, 8743, 8750, 8761, 8730] },
      { title: 'Forging', achievements: [8714] },
    ],
  },

  // Armor sets (no single item to check, so these never show Owned)
  {
    id: 'leg-obsidian-armor',
    kind: 'Legendary armor',
    name: 'Obsidian Armor',
    subtitle: 'Legendary armor · Secrets of the Obscure',
    note: 'Lyhr in the Wizard\'s Tower crafts each piece. Suffusing it afterwards gives the second look.',
    sections: [
      { title: 'Gifts', achievements: [7128, 7051, 7096, 7098, 7214, 7219, 7240] },
      { title: 'Skins', achievements: [7802, 8064, 8093] },
    ],
  },
  {
    id: 'leg-envoy-armor',
    kind: 'Legendary armor',
    name: 'Perfected Envoy Armor',
    subtitle: 'Legendary armor · Raids',
    note: 'Both collections need raid drops and Legendary Insights.',
    sections: [{ title: 'Collections', achievements: [2646, 3012] }],
  },
  {
    id: 'leg-glorious-armor',
    kind: 'Legendary armor',
    name: 'Ardent Glorious Armor',
    subtitle: 'Legendary armor · PvP',
    note: 'Each of the six pieces is a Mystic Forge upgrade: one of each gift below plus the matching ascended PvP piece (Ardent Glorious, Glorious Hero\'s or Mistforged). The targets count gifts you hold, so lower them as you forge pieces. Needs Heart of Thorns.',
    itemsTitle: 'Gifts (one of each per piece)',
    sections: [],
    unlocks: [
      { kind: 'item', id: 84174, need: 6, name: 'Gift of Competitive Prosperity', effect: 'Mist Core Fragment + 15 Mystic Clovers + Gifts of Condensed Might and Magic', icon: 'https://render.guildwars2.com/file/431022DBDD2A2AAF4B03B7093DF6496ACC082DB4/1767204.png' },
      { kind: 'item', id: 82350, need: 6, name: 'Gift of Competitive Prowess', effect: 'Record of League Victories + Eldritch Scroll + 50 Obsidian Shards + Cube of Stabilized Dark Energy', icon: 'https://render.guildwars2.com/file/69B24461E9292791F558D0BDDAE2D9F1CE510D19/1767205.png' },
      { kind: 'item', id: 84203, need: 6, name: 'Gift of Competitive Dedication', effect: 'Record of League Participation + Glob of Condensed Spirit Energy + Star of Glory + Jar of Distilled Glory', icon: 'https://render.guildwars2.com/file/7AA79315EC7556EE2BD307E20AE39071CAA76EF4/1767203.png' },
    ],
    steps: [
      ['armor', 'Get the six ascended PvP armor pieces', 'Ascended Armor League Vendor in the Heart of the Mists'],
      ['forge', 'Forge each piece in the Mystic Forge', 'The three gifts + the ascended piece'],
    ],
  },
  {
    id: 'leg-triumphant-armor',
    kind: 'Legendary armor',
    name: 'Triumphant Hero\'s Armor',
    subtitle: 'Legendary armor · World vs. World',
    note: 'Each of the six pieces is a Mystic Forge upgrade: one of each gift below plus the matching ascended Triumphant Hero\'s (or Mistforged, at WvW rank 500) piece. The targets count gifts you hold, so lower them as you forge pieces. Needs Heart of Thorns.',
    itemsTitle: 'Gifts (one of each per piece)',
    sections: [],
    unlocks: [
      { kind: 'item', id: 82746, need: 6, name: 'Gift of War Prosperity', effect: 'Gift of Battle + 15 Mystic Clovers + Gifts of Condensed Might and Magic', icon: 'https://render.guildwars2.com/file/FF36531138CD609728929AEBF646F4B72849D222/1766741.png' },
      { kind: 'item', id: 84168, need: 6, name: 'Gift of War Prowess', effect: 'Legendary War Insight + Eldritch Scroll + 50 Obsidian Shards + Cube of Stabilized Dark Energy', icon: 'https://render.guildwars2.com/file/1B5BC43409657C7F0C3DEE7C746D512AE9CB01F8/1766742.png' },
      { kind: 'item', id: 83259, need: 6, name: 'Gift of War Dedication', effect: 'Certificate of Honor + Glob of Condensed Spirit Energy + Certificate of Heroics + more', icon: 'https://render.guildwars2.com/file/BD52D4F9396E52280A04225413CD295C039FCB39/1766740.png' },
    ],
    steps: [
      ['armor', 'Get the six ascended Triumphant Hero\'s pieces', 'Legendary Commander War Razor in any WvW spawn, for Skirmish Claim Tickets'],
      ['forge', 'Forge each piece in the Mystic Forge', 'The three gifts + the ascended piece'],
    ],
  },
  {
    id: 'leg-eikasia',
    kind: 'Legendary armor',
    name: 'Eikasia, Mists-Grasper',
    subtitle: 'Legendary gloves · Fractals',
    itemIds: [105171, 105293, 105317],
    note: 'Finishing Incursive Investigation gives the gloves in one armor weight. The other two weights can be bought afterwards.',
    sections: [
      { title: 'Meta achievement', achievements: [8826] },
      // The rest of the Incursive Investigation category; the meta counts a set number of these
      { title: 'Incursions', achievements: [8840, 8841, 8835, 8822, 8831, 8810, 8851, 8825, 8819, 8846, 8847, 8832, 8848, 8821, 8820, 8811, 8827, 8842, 8830, 8817, 8828, 8844, 8823, 8814, 8824, 8833] },
    ],
  },
  {
    id: 'leg-selachimorpha',
    kind: 'Legendary armor',
    name: 'Selachimorpha',
    subtitle: 'Legendary aquabreather · Visions of Eternity',
    itemIds: [106178, 106658, 105921],
    note: 'Crafting it once unlocks all three armor weights.',
    sections: [{ title: 'Precursor', achievements: [8869] }],
    steps: [
      ['agaleus', 'Agaleus (precursor)', 'Reward for Acquiring Agaleus', 105738],
      ['survivors', 'Gift of the Survivors', 'Sold by Castaway Agnes', 106712],
      ['people', 'Gift of the People', 'Sold by Canach', 105804],
      ['castoran', 'Gift of Castoran Mastery', 'Gift of Adventure + Gift of the Seas + Bloodstone Shard + 250 Obsidian Shards', 105649],
      ['forge', 'Forge Selachimorpha', 'Mystic Forge: Agaleus + the three gifts'],
    ],
  },
];
