export const LASER_INTERVAL_MS = 3000;
const LASER_CYCLE_MS = LASER_INTERVAL_MS * 2;
const LASER_WARNING_MS = 500;

export function laserState(elapsedMs: number, offsetMs = 0): 'active' | 'idle' | 'warning' {
  const time = (((elapsedMs + offsetMs) % LASER_CYCLE_MS) + LASER_CYCLE_MS) % LASER_CYCLE_MS;
  if (time < LASER_INTERVAL_MS) return 'active';
  return time >= LASER_CYCLE_MS - LASER_WARNING_MS ? 'warning' : 'idle';
}
