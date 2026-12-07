// What a build kit can offer, beyond what the API lists on its own.

/** The "Relics—… Set N" achievements: one bit per relic. */
export const RELIC_SETS = [7685, 8550, 7686, 7684, 7960, 8363, 8446, 8725, 8959, 9101, 9266, 9361];

// [itemId, recipeId] picked from the level 80 Chef and crafting recipes builds commonly use.
// (The ascended Sous-Vide steaks, flatbreads and oyster soups are left out: the API's craftable
// versions are Gourmet Feasts for a group, not single servings.)
export const CONSUMABLES: Record<'Food' | 'Utility', [number, number][]> = {
  Food: [
    [86997, 12661], [41569, 7230], [12485, 3015], [12467, 3124], [96578, 13842], [97767, 13699],
    [95942, 13675], [87076, 12658], [12471, 3079], [72575, 10747], [12464, 3120],
  ],
  Utility: [
    [9443, 5401], [67530, 9896], [9476, 4438], [67524, 9897], [48917, 7839], [48916, 7841], [48915, 7840],
    [67528, 9900], [9461, 4485], [67529, 9899], [81157, 12045], [81079, 12049], [72510, 10959], [73191, 10972],
    [76833, 10709], [89157, 12950], [43451, 7233], [77567, 11749],
  ],
};

/** Bump when the lists above change so browsers drop their cached copy. */
export const BUILD_KIT_VERSION = 3;
