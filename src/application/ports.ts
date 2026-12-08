// What the application needs from the outside world, as interfaces. The infrastructure layer
// provides the real implementations; tests can pass simple fakes.

export interface Gw2Api {
  /** GET a public endpoint (path relative to /v2, query included). Throws on failure. */
  get<T>(path: string): Promise<T>;
  /** GET an account endpoint with the player's API key. Throws on failure. */
  getWithKey<T>(path: string, key: string): Promise<T>;
  /** GET `path?ids=…` in chunks of 200 ids. Ids the API doesn't know are skipped. */
  getMany<T>(path: string, ids: (number | string)[]): Promise<T[]>;
  /** As getMany, with the player's API key. */
  getManyWithKey<T>(path: string, ids: (number | string)[], key: string): Promise<T[]>;
}

/** One piece of a wiki section, reduced to text: never the wiki's own markup. */
export type WikiBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'item'; text: string }
  | { kind: 'table'; head: string[]; rows: { cells: string[]; inactive?: boolean }[] };

/** How the wiki says to get something: its page title and the acquisition section. */
export interface WikiAcquisition { title: string; blocks: WikiBlock[] }

/** The Guild Wars 2 wiki. It only ever receives page names, never anything about the player. */
export interface Wiki {
  /**
   * The acquisition section of the first of `pages` that exists (the wiki's naming isn't consistent,
   * so callers pass their guesses best first). `blocks` is empty if it has no such section; null if no page exists.
   */
  acquisition(pages: string[]): Promise<WikiAcquisition | null>;
}

/** Small JSON values kept between visits. Failures (private mode, full storage) are ignored. */
export interface KeyValueStore {
  get<T>(key: string, fallback: T): T;
  set(key: string, value: unknown): void;
  remove(key: string): void;
}

/**
 * Larger values kept between visits, such as the last account sync (bags and all). Values go in
 * as they are, Sets and Dates included. Every call resolves, to undefined when storage fails.
 */
export interface BlobStore {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

/** One account's synced data and when it last changed (ms since 1970). */
export interface SavedData { data: Record<string, unknown>; updatedAt: number }

/**
 * Tracktastic's sync service, which keeps one SavedData per GW2 account. Every call carries a
 * short-lived GW2 subtoken, which the service checks with the GW2 API to learn the account.
 */
export interface SyncServer {
  /** The account's saved data, or null if nothing is saved yet. */
  load(token: string): Promise<SavedData | null>;
  /**
   * Saves the data and returns what the service now holds. That is the service's own newer copy
   * when another device saved more recently (the newest copy wins).
   * `keepalive` lets the request finish while the page closes.
   */
  save(token: string, saved: SavedData, keepalive?: boolean): Promise<SavedData>;
  /** Deletes the account's saved data. */
  remove(token: string): Promise<void>;
}

/** Thrown by a SyncServer when the service doesn't accept the token. */
export class SyncAuthError extends Error {}
