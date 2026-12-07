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

/** Small JSON values kept between visits. Failures (private mode, full storage) are ignored. */
export interface KeyValueStore {
  get<T>(key: string, fallback: T): T;
  set(key: string, value: unknown): void;
  remove(key: string): void;
}
