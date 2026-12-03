/**
 * Event fundraising target repository.
 * Mirrors a Firestore `/settings/eventTargets` document for easy migration.
 */

export type EventTargetsMap = Record<string, number>;

export interface EventTargetRepository {
  subscribe(onData: (targets: EventTargetsMap) => void): () => void;
  setTarget(eventName: string, targetAmount: number): Promise<EventTargetsMap>;
  removeTarget(eventName: string): Promise<EventTargetsMap>;
}

const TARGETS_KEY = 'wim_sponsor_tracker_v1_event_targets';
const TARGETS_INIT_KEY = 'wim_sponsor_tracker_v1_event_targets_init';

const DEFAULT_TARGETS: EventTargetsMap = {
  'Annual WIM Gala & Networking Dinner': 150000,
  'Mine Site Visit & Safety Workshop': 80000,
  'First-Year Mentorship & Bursary Drive': 50000,
  'Women in STEM Career Expo': 60000,
};

class LocalEventTargetRepository implements EventTargetRepository {
  private subscribers = new Set<(targets: EventTargetsMap) => void>();

  private readRaw(): EventTargetsMap {
    try {
      const initialized = window.localStorage.getItem(TARGETS_INIT_KEY);
      const raw = window.localStorage.getItem(TARGETS_KEY);

      if (!initialized && !raw) {
        this.writeRaw(DEFAULT_TARGETS);
        return { ...DEFAULT_TARGETS };
      }

      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return {};

      const clean: EventTargetsMap = {};
      Object.entries(parsed).forEach(([k, v]) => {
        const num = Number(v);
        if (k.trim() && Number.isFinite(num) && num >= 0) {
          clean[k.trim()] = num;
        }
      });
      return clean;
    } catch {
      return {};
    }
  }

  private writeRaw(targets: EventTargetsMap): void {
    window.localStorage.setItem(TARGETS_KEY, JSON.stringify(targets));
    window.localStorage.setItem(TARGETS_INIT_KEY, 'true');
    this.subscribers.forEach((cb) => cb(targets));
  }

  subscribe(onData: (targets: EventTargetsMap) => void): () => void {
    this.subscribers.add(onData);
    onData(this.readRaw());
    return () => {
      this.subscribers.delete(onData);
    };
  }

  async setTarget(eventName: string, targetAmount: number): Promise<EventTargetsMap> {
    const key = eventName.trim();
    if (!key) return this.readRaw();
    const current = this.readRaw();
    const next: EventTargetsMap = { ...current };
    const safeAmount = Number.isFinite(targetAmount) && targetAmount > 0 ? targetAmount : 0;
    next[key] = Math.round(safeAmount * 100) / 100;
    this.writeRaw(next);
    return next;
  }

  async removeTarget(eventName: string): Promise<EventTargetsMap> {
    const current = this.readRaw();
    const next = { ...current };
    delete next[eventName.trim()];
    this.writeRaw(next);
    return next;
  }
}

export const eventTargetRepository: EventTargetRepository = new LocalEventTargetRepository();
