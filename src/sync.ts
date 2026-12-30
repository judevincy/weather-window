/**
 * Keeps the saved places in the signed-in Home Assistant user's own data, so every
 * device with that login shows the same list. Only works inside the Home Assistant
 * panel, where the parent page shares our origin; elsewhere places stay in the browser.
 */
import { samePlace, validLocation } from './config';
import type { Location } from './weather/types';

const KEY = 'weather_window';

interface Connection {
  sendMessagePromise<T>(message: object): Promise<T>;
  /** Subscribes again by itself after a lost connection. */
  subscribeMessage<T>(callback: (message: T) => void, message: object): Promise<() => Promise<void>>;
}

interface Store {
  places: Location[];
  /** Home Assistant user this browser's list was last matched with. */
  user: string | null;
}

async function connect(): Promise<Connection | null> {
  if (window.parent === window) return null;
  try {
    const shared = (window.parent as unknown as { hassConnection?: Promise<{ conn: Connection }> }).hassConnection;
    return shared ? (await shared).conn : null;
  } catch {
    return null; // another origin, or not Home Assistant
  }
}

export class PlaceSync {
  private conn: Connection | null = null;
  private user: string | null = null;
  private ready = false;

  constructor(private store: Store, private onChange: (places: Location[], user: string | null) => void) {}

  async start(): Promise<void> {
    const conn = await connect();
    if (!conn) return;
    try {
      this.user = (await conn.sendMessagePromise<{ id: string }>({ type: 'auth/current_user' })).id;
      this.conn = conn;
      const stop = await conn.subscribeMessage<{ value: { places?: unknown } | null }>(
        ({ value }) => this.receive(Array.isArray(value?.places) ? value.places.filter(validLocation) : null),
        { type: 'frontend/subscribe_user_data', key: KEY },
      );
      // The connection belongs to the parent page and outlives this frame.
      window.addEventListener('pagehide', () => void stop().catch(() => undefined));
    } catch (err) {
      console.warn('Places are not synced:', err);
    }
  }

  /** Call after the user edits the list. */
  push(places: Location[]): void {
    this.store.places = places;
    if (!this.conn || !this.ready) return this.unmatch();
    this.conn.sendMessagePromise({ type: 'frontend/set_user_data', key: KEY, value: { places } }).catch((err: unknown) => {
      console.warn('Places are not synced:', err);
      this.unmatch();
    });
  }

  /** This browser has edits Home Assistant has not seen, so merge next time. */
  private unmatch(): void {
    if (this.store.user !== null) this.adopt(this.store.places, null);
  }

  private adopt(places: Location[], user: string | null): void {
    this.store = { places, user };
    this.onChange(places, user);
  }

  private receive(shared: Location[] | null): void {
    this.ready = true;
    const { places, user } = this.store;
    if (user !== null) {
      // Already matched: Home Assistant's list wins, removals included. If someone else
      // used this browser before, their places are not passed on.
      return this.adopt(shared ?? [], this.user);
    }
    const extra = places.filter((p) => !(shared ?? []).some((q) => samePlace(p, q)));
    this.adopt([...(shared ?? []), ...extra], this.user);
    if (extra.length) this.push(this.store.places);
  }
}
