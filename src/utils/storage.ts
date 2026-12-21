import { FarmState } from '../types/farm';

const STORAGE_KEY = 'aquasense3d_farm_state_v1';

export function loadFarmState(): FarmState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FarmState;
    if (!parsed || !parsed.plants || !parsed.zones || !parsed.tank) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveFarmState(state: FarmState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function clearFarmState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
