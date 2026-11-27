import { registerSW } from 'virtual:pwa-register';

/**
 * Service worker registration in "prompt" mode: a new version is never applied on its own
 * (that would reload the page in the middle of an exam); the app shows a notice instead.
 */
type Listener = () => void;
let needRefresh = false;
let update: ((reload?: boolean) => Promise<void>) | null = null;
const listeners = new Set<Listener>();

export function startServiceWorker() {
  update = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefresh = true;
      listeners.forEach((l) => l());
    },
  });
}

export const updateStore = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => needRefresh,
  dismiss() {
    needRefresh = false;
    listeners.forEach((l) => l());
  },
  apply: () => update?.(true),
};
