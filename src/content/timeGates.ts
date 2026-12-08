import type { Goal, TimeGate } from '@/domain/model';

// Waits in a goal that the API can't show: collection timers, once-a-day drops and weekly limits.
// Written from wiki.guildwars2.com (each goal's page, December 2026). Daily crafts such as Lump of
// Mithrillium aren't listed here: the shopping list finds those in the recipes on its own.

const BY_GOAL: Record<string, TimeGate[]> = {
  'skyscale-ls4': [
    { text: 'Each new collection opens 2 hours after you finish the previous one (the Waiting for Gorrik effect), 8 hours in all.', days: 8 / 24 },
    { text: 'Skyscale Care needs at least 3 days: up to four contributions a day, across 2 daily resets.', days: 3 },
    { text: 'The wiki puts the least time end to end at 3 days and 8 hours.', days: 3 + 8 / 24 },
  ],
  aurora: [
    { text: 'Draconis Mons Master needs 16 Druid Runestones, which drop once per day: start this one early.', days: 16 },
    { text: 'Crystallized Suet (Bitterfrost Frontier Master) drops from five chests in The Bitter Cold, each openable once per day per character.' },
    { text: 'Ancient Cipher (Siren\'s Landing Master) drops from chests in Abaddon\'s Reliquary, openable twice per day per character.' },
    { text: 'Map materials such as Bloodstone Chip and Petrified Burl come from resource nodes, which refresh daily.' },
  ],
  'leg-envoy-armor': [
    { text: 'Legendary Insights are limited each week (up to 78 with every raid, bounty and quickplay raid), so each set takes several weeks.' },
    { text: 'For the first set, Gorseval has to be defeated in five separate weeks for the Spirit Thread.', days: 28 },
  ],
  'leg-triumphant-armor': [
    { text: 'WvW Skirmish Claim Tickets are capped at 365 a week, about 4 weeks for one full weight.', days: 28 },
  ],
  'leg-warbringer': [
    { text: 'At most 455 Skirmish Claim Tickets a week (365 plus 90), so at least 7 weeks.', days: 49 },
  ],
  'leg-ad-infinitum': [
    { text: 'It needs 4 Fractal Journals, each taking 4 to 5 days at best.', days: 16 },
  ],
  'leg-klobjarne-geirr': [
    { text: 'The Janthir vendors sell at most 7 a week each (21 a week), about 5 weeks.', days: 35 },
  ],
};

// Every Gen 3 weapon goes through the Gift of Jade Mastery
const GEN3: TimeGate[] = [
  { text: 'Gift of Jade Mastery needs 100 Antique Summoning Stones. At most 17 a week from vendors, the Dragon\'s End meta and challenge-mode strikes: about 6 weeks, or buy them on the Trading Post.', days: 42 },
];

/**
 * Materials the game lets each account make once a day: item id → the id /v2/account/dailycrafting
 * reports (the API spells Mithrillium with one l). The wiki marks these recipes "time gated".
 */
export const DAILY_CRAFTS: Record<number, string> = {
  43772: 'charged_quartz_crystal',
  46744: 'glob_of_elder_spirit_residue',
  46742: 'lump_of_mithrilium',
  46740: 'spool_of_silk_weaving_thread',
  46745: 'spool_of_thick_elonian_cord',
};

/** The goal with its time gates attached, if it has any. */
export function withTimeGates(goal: Goal): Goal {
  const gates = BY_GOAL[goal.id] || (goal.subtitle?.includes('Gen 3') ? GEN3 : null);
  return gates ? { ...goal, timeGates: gates } : goal;
}
