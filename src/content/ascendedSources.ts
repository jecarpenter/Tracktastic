import type { AscendedSource, Cost } from '@/domain/ascended';

// Ascended gear vendors and their prices, from the GW2 wiki's Ascended armor, weapon, trinket and
// back item pages (December 2026). Currency ids are /v2/currencies, item ids /v2/items; coin is
// in copper. The numbers (`n`) are saved with goals, so never reuse or renumber them.

const c = (currency: number, amount: number): Cost => ({ currency, amount });
const i = (item: number, amount: number): Cost => ({ item, amount });
const gold = (g: number) => c(1, g * 10000);
const mark = (amount: number): Cost => ({ mark: true, amount });

const COIN = 1, KARMA = 2, LAUREL = 3, BADGE = 15, COMMENDATION = 16, PRISTINE = 24, TICKET = 26, BANDIT = 27, MAGNETITE = 28,
  UNBOUND = 32, ASCENDED_GLORY = 33, VOLATILE = 45, VOUCHER = 46, ACCLAIM = 63, ANCIENT = 66, URSUS = 76, RELIC = 7;
const RESEARCH_PAGE = 73834, GLORY = 70820, MEMORY = 71581, MATRIX = 79230, ECTO = 19721,
  RUBY = 79280, WOOD = 79469, BERRY = 79899, JADE = 80332, ORCHID = 81127, PEARL = 81706, DIFLUORITE = 86977, MOTE = 90783, ICE = 92272;

/** The stats vendors of fixed-stat ("predefined") gear carry. */
const CORE = ["Apothecary's", "Berserker's", 'Valkyrie', "Captain's", "Cavalier's", 'Celestial', "Cleric's", 'Dire', "Knight's", 'Rabid', "Rampager's", "Soldier's"];
const LW3 = 'Needs Living World Season 3';
const LW4 = 'Needs Living World Season 4';

export const ASCENDED_SOURCES: AscendedSource[] = [
  // Armor
  {
    n: 1, name: 'Fractals', vendor: 'BLING-9009', where: 'Mistlock Observatory', stats: 'any',
    cost: {
      small: [i(RESEARCH_PAGE, 12), c(RELIC, 400), gold(2), mark(3)], Helm: [i(RESEARCH_PAGE, 12), c(RELIC, 400), gold(2), mark(3)],
      Leggings: [i(RESEARCH_PAGE, 16), c(RELIC, 600), gold(2), mark(4)], Coat: [i(RESEARCH_PAGE, 24), c(RELIC, 800), gold(3), mark(4)],
      one: [i(RESEARCH_PAGE, 24), c(RELIC, 800), gold(5), mark(3)], off: [i(RESEARCH_PAGE, 24), c(RELIC, 800), gold(5), mark(3)],
      two: [i(RESEARCH_PAGE, 24), c(RELIC, 800), gold(5), mark(3)],
    },
  },
  {
    n: 2, name: 'PvP', vendor: 'Ascended Armor and Weapon League Vendors', where: 'Heart of the Mists', stats: 'any',
    cost: {
      small: [c(ASCENDED_GLORY, 150), i(GLORY, 250), gold(2), mark(3)], Helm: [c(ASCENDED_GLORY, 150), i(GLORY, 250), gold(2), mark(3)],
      Leggings: [c(ASCENDED_GLORY, 200), i(GLORY, 250), gold(2), mark(4)], Coat: [c(ASCENDED_GLORY, 400), i(GLORY, 250), gold(3), mark(4)],
      one: [c(ASCENDED_GLORY, 400), i(GLORY, 250), gold(5), mark(3)], off: [c(ASCENDED_GLORY, 400), i(GLORY, 250), gold(5), mark(3)],
      two: [c(ASCENDED_GLORY, 400), i(GLORY, 250), gold(5), mark(3)],
      Amulet: [c(ASCENDED_GLORY, 125), i(GLORY, 170)], Ring: [c(ASCENDED_GLORY, 150), i(GLORY, 170)], Accessory: [c(ASCENDED_GLORY, 100), i(GLORY, 170)],
    },
  },
  {
    n: 3, name: 'WvW', vendor: 'Skirmish Supervisor', where: 'Any WvW map', stats: 'any',
    note: "Armor needs the Triumphant armor skin from the Triumphant Armor Reward Track",
    cost: {
      small: [c(TICKET, 175), i(MEMORY, 250), gold(2), mark(3)], Helm: [c(TICKET, 175), i(MEMORY, 250), gold(2), mark(3)],
      Leggings: [c(TICKET, 260), i(MEMORY, 250), gold(2), mark(4)], Coat: [c(TICKET, 350), i(MEMORY, 250), gold(3), mark(4)],
      one: [c(TICKET, 350), i(MEMORY, 250), gold(5), mark(3)], off: [c(TICKET, 350), i(MEMORY, 250), gold(5), mark(3)],
      two: [c(TICKET, 350), i(MEMORY, 250), gold(5), mark(3)],
      Amulet: [c(TICKET, 260), i(MEMORY, 250)], Ring: [c(TICKET, 350), i(MEMORY, 250)], Accessory: [c(TICKET, 175), i(MEMORY, 250)],
    },
  },
  {
    n: 4, name: 'WvW, Mistforged (no marks)', vendor: 'Skirmish Supervisor', where: 'Any WvW map', stats: 'any',
    note: "Needs the Triumphant Hero's armor skin and WvW rank 500",
    cost: {
      small: [c(TICKET, 350), i(MEMORY, 500), gold(2)], Helm: [c(TICKET, 350), i(MEMORY, 500), gold(2)],
      Leggings: [c(TICKET, 520), i(MEMORY, 500), gold(2)], Coat: [c(TICKET, 700), i(MEMORY, 500), gold(3)],
    },
  },
  {
    n: 5, name: 'Raids', vendor: 'Basic Magnetite Exchange Operative', where: "Lion's Arch Aerodrome", stats: CORE,
    cost: {
      small: [c(MAGNETITE, 150), gold(5)], Helm: [c(MAGNETITE, 175), c(COIN, 75000)],
      Leggings: [c(MAGNETITE, 275), gold(10)], Coat: [c(MAGNETITE, 400), gold(15)],
      Amulet: [c(MAGNETITE, 150), gold(10)], Ring: [c(MAGNETITE, 175), gold(10)], Accessory: [c(MAGNETITE, 200), gold(10)],
    },
  },
  {
    n: 9, name: 'Raids', vendor: 'Basic Magnetite Exchange Operative', where: "Lion's Arch Aerodrome", stats: 'any',
    cost: { one: [c(MAGNETITE, 250), gold(15)], off: [c(MAGNETITE, 250), gold(15)], two: [c(MAGNETITE, 500), gold(30)] },
  },
  {
    n: 6, name: 'PvP tournaments', vendor: 'Lambdin the Latish', where: 'Heart of the Mists', stats: 'any',
    note: "Glorious Hero's armor, paid in tournament vouchers",
    cost: { small: [c(VOUCHER, 10)], Helm: [c(VOUCHER, 10)], Leggings: [c(VOUCHER, 10)], Coat: [c(VOUCHER, 10)] },
  },
  {
    n: 7, name: "Wizard's Vault", vendor: "Wizard's Vault", where: 'Anywhere', stats: 'any',
    note: 'A few per season',
    cost: { one: [c(ACCLAIM, 600)], off: [c(ACCLAIM, 600)], two: [c(ACCLAIM, 600)] },
  },
  {
    n: 8, name: 'Raid back item', vendor: 'Scholar Glenna', where: 'Raid wings', stats: 'any',
    cost: { Back: [c(MAGNETITE, 600), gold(20)] },
  },
  // Trinkets
  {
    n: 20, name: 'Laurels', vendor: 'Laurel Merchant', where: 'Any major city', stats: [...CORE, "Nomad's", 'Sinister'],
    cost: { Amulet: [c(LAUREL, 30)], Ring: [c(LAUREL, 35)], Accessory: [c(LAUREL, 40), i(ECTO, 50)] },
  },
  {
    n: 21, name: 'Laurels and badges', vendor: 'WvW Laurel Merchant', where: 'Any WvW map', stats: CORE,
    cost: { Amulet: [c(LAUREL, 20), c(BADGE, 250)], Ring: [c(LAUREL, 25), c(BADGE, 250)], Accessory: [c(LAUREL, 40), i(ECTO, 50)] },
  },
  {
    n: 22, name: 'Guild commendations', vendor: 'Guild Commendation Trader', where: 'Guild halls and Guild Initiative Headquarters', stats: CORE,
    cost: { Accessory: [c(COMMENDATION, 12), gold(5)] },
  },
  {
    n: 23, name: 'Fractals, fixed stats', vendor: 'BUY-2046 PFR', where: 'Mistlock Observatory', stats: CORE,
    cost: { Ring: [c(PRISTINE, 10)] },
  },
  {
    n: 24, name: 'Fractals, any stats', vendor: 'BUY-2046 PFR', where: 'Mistlock Observatory', stats: 'any',
    cost: { Amulet: [c(PRISTINE, 100), i(MATRIX, 2)], Ring: [c(PRISTINE, 100), i(MATRIX, 2)], Accessory: [c(PRISTINE, 100), i(MATRIX, 2)] },
  },
  {
    n: 25, name: 'End of Dragons', vendor: 'Zazzl / Archaeologist Vorri', where: "Arborstone / Lion's Arch", stats: 'any',
    note: 'Needs End of Dragons',
    cost: { Amulet: [c(MAGNETITE, 50), gold(2)], Ring: [c(MAGNETITE, 30), gold(1)], Accessory: [c(MAGNETITE, 30), gold(1)] },
  },
  {
    n: 26, name: 'Bloodstone Fen', vendor: 'Scholar Rakka', where: 'Bloodstone Fen', stats: 'any', note: `${LW3}, episode 1`,
    cost: { Amulet: [i(RUBY, 125), c(UNBOUND, 3000)], Ring: [i(RUBY, 100), c(UNBOUND, 2000)], Back: [i(RUBY, 200), c(UNBOUND, 5000)] },
  },
  {
    n: 27, name: 'Ember Bay', vendor: 'Scholar Surra', where: 'Ember Bay', stats: 'any', note: `${LW3}, episode 2`,
    cost: { Accessory: [i(WOOD, 150), c(UNBOUND, 4000)], Back: [i(WOOD, 200), c(UNBOUND, 5000)] },
  },
  {
    n: 28, name: 'Bitterfrost Frontier', vendor: 'Slooshoo', where: 'Bitterfrost Frontier', stats: 'any', note: `${LW3}, episode 3`,
    cost: { Ring: [i(BERRY, 200), c(UNBOUND, 2000)], Accessory: [i(BERRY, 300), c(UNBOUND, 4000)], Back: [i(BERRY, 400), c(UNBOUND, 5000)] },
  },
  {
    n: 29, name: 'Lake Doric', vendor: 'Quartermaster Hitchens', where: 'Lake Doric', stats: 'any', note: `${LW3}, episode 4`,
    cost: { Amulet: [i(JADE, 125), c(UNBOUND, 3000)], Back: [i(JADE, 200), c(UNBOUND, 5000)] },
  },
  {
    n: 30, name: 'Draconis Mons', vendor: 'Supplymaster Hanjo', where: 'Draconis Mons', stats: 'any', note: `${LW3}, episode 5`,
    cost: { Amulet: [i(ORCHID, 125), c(UNBOUND, 3000)], Ring: [i(ORCHID, 100), c(UNBOUND, 2000)] },
  },
  {
    n: 31, name: "Siren's Landing", vendor: 'Provisioner Anlana', where: "Siren's Landing", stats: 'any', note: `${LW3}, episode 6`,
    cost: { Amulet: [i(PEARL, 125), c(UNBOUND, 3000)], Back: [i(PEARL, 200), c(KARMA, 315000)] },
  },
  {
    n: 32, name: 'Sandswept Isles', vendor: 'Ethall', where: 'Sandswept Isles', stats: 'any', note: `${LW4}, episode 2`,
    cost: { Ring: [i(DIFLUORITE, 100), c(VOLATILE, 2000)], Accessory: [i(DIFLUORITE, 150), c(VOLATILE, 4000)] },
  },
  {
    n: 33, name: 'Dragonfall', vendor: 'Dragonfall quartermasters', where: 'Dragonfall', stats: 'any', note: `${LW4}, episode 6`,
    cost: { Amulet: [i(MOTE, 125), c(VOLATILE, 3000)], Ring: [i(MOTE, 100), c(VOLATILE, 2000)], Accessory: [i(MOTE, 150), c(VOLATILE, 4000)] },
  },
  {
    n: 34, name: 'Bjora Marches', vendor: 'Bright Shore / Humble Stone', where: 'Bjora Marches', stats: 'any', note: 'Needs The Icebrood Saga, episodes 1 and 2',
    cost: { Amulet: [i(ICE, 375), c(KARMA, 56000)], Accessory: [i(ICE, 375), c(KARMA, 56000)] },
  },
  {
    n: 35, name: 'Janthir, Ancient Coins', vendor: 'Emlyn Digby', where: 'Lowland Shore', stats: 'any', note: 'Needs Janthir Wilds',
    cost: { Ring: [c(ANCIENT, 800), gold(4)] },
  },
  {
    n: 36, name: 'Janthir, Ursus Oblige', vendor: 'Ward Trader Sampaguita', where: 'Bava Nisos', stats: 'any', note: 'Needs Janthir Wilds',
    cost: { Ring: [c(URSUS, 550), gold(5)] },
  },
  {
    n: 37, name: 'Silverwastes', vendor: 'Priory Historian', where: 'The Silverwastes', stats: ['Sinister'],
    cost: { Amulet: [c(BANDIT, 1000), gold(10)], Ring: [c(BANDIT, 1000), gold(10)], Accessory: [c(BANDIT, 1000), gold(10)] },
  },
];
