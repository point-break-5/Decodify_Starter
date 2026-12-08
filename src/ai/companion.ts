import { askJson, publicWait } from './client';
import { lastReport } from './director';
import type { LevelDef } from '../types';

/**
 * Bit's brain. One request per level visit returns a whole plan: a mission, a
 * rescue power and everything Bit and the Keeper say. The model chooses; the
 * game checks the choice fits the level and keeps the rules. A local plan is
 * in place before the request starts, so play never waits.
 */

export const POWERS = ['shield', 'glide', 'magnet'] as const;
export type Power = (typeof POWERS)[number];

const MISSIONS = ['coins', 'stomps', 'streak'] as const;

export interface Mission {
  kind: (typeof MISSIONS)[number];
  count: number;
}

export interface Plan {
  hello: string;
  mission: Mission;
  power: Power;
  rescue: string;
  keeper: string[];
  win: string;
  lose: string;
}

/** What a level contains, as far as Bit is concerned. */
export interface Facts {
  name: string;
  coins: number;
  walkers: number;
  lasers: number;
  phases: number;
  drone: boolean;
}

export function readFacts(level: LevelDef): Facts {
  const count = (type: string) =>
    (level.objects ?? []).filter((object) => object.type === type).length;
  return {
    name: level.name,
    coins: count('coin'),
    walkers: count('enemy.walker'),
    lasers: count('hazard.laser'),
    phases: count('switch.phase'),
    drone: count('enemy.drone') > 0,
  };
}

/** Keep a mission possible in this level, whatever the model asked for. */
export function fitMission({ kind, count }: Mission, facts: Facts): Mission {
  if (kind === 'stomps' && facts.walkers > 0) {
    return { kind, count: clamp(count, 1, facts.walkers) };
  }
  if (kind === 'streak' && facts.coins >= 10) return { kind, count: clamp(count, 2, 4) };
  const most = Math.max(1, Math.floor(facts.coins * 0.8));
  return { kind: 'coins', count: clamp(count, Math.min(5, most), most) };
}

export function missionText({ kind, count }: Mission, value: number): string {
  const progress = `${Math.min(value, count)}/${count}`;
  if (kind === 'stomps') return `Stomp walkers ${progress}`;
  if (kind === 'streak') return `Quick coin streak ${progress}`;
  return `Grab coins ${progress}`;
}

export function localPlan(facts: Facts): Plan {
  const struggling = lastReport()?.outcome === 'gameover';
  const kind = facts.walkers > 1 ? 'stomps' : 'coins';
  let power: Power = 'magnet';
  let rescue = 'Coin magnet on. Let them come to you.';
  if (facts.lasers > 0 || facts.walkers > 0) {
    power = 'shield';
    rescue = 'Shield up! It takes one hit for you.';
  } else if (facts.phases > 0) {
    power = 'glide';
    rescue = 'Glide ready. Hold jump while you fall.';
  }
  let hello = 'I am with you. Press E if you need a hand.';
  if (facts.drone) hello = 'A drone hunts here. Hide in shelters. E calls me.';
  else if (facts.lasers > 0) hello = 'Lasers ahead. Cross when they go dark. E calls me.';
  return {
    hello,
    mission: fitMission(
      { kind, count: kind === 'stomps' ? 2 : facts.coins * (struggling ? 0.3 : 0.6) },
      facts,
    ),
    power,
    rescue,
    keeper: [],
    win: 'Clean work. I knew that robot had style.',
    lose: 'Every crash is data. Call me with E next time.',
  };
}

const isLine = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '' && value.length <= 100;

export function isPlan(value: unknown): value is Plan {
  const plan = value as Partial<Plan> | null;
  return (
    typeof plan === 'object' &&
    plan !== null &&
    [plan.hello, plan.rescue, plan.win, plan.lose].every(isLine) &&
    POWERS.includes(plan.power as Power) &&
    typeof plan.mission === 'object' &&
    plan.mission !== null &&
    MISSIONS.includes(plan.mission.kind) &&
    Number.isFinite(plan.mission.count) &&
    Array.isArray(plan.keeper) &&
    plan.keeper.length <= 4 &&
    plan.keeper.every(isLine)
  );
}

/** Ask the model for this level's plan. Null means keep the local one. */
export async function requestPlan(facts: Facts): Promise<Plan | null> {
  const last = lastReport();
  const history = last
    ? `Their last level: ${last.outcome} on "${last.level}" with ${last.coins} coins and ${last.lives} lives.`
    : 'They just started playing.';
  const plan = await askJson(
    `You are Bit, a witty flying robot who helps the player in the platformer Decodify.
Level "${facts.name}": ${facts.coins} coins, ${facts.walkers} walkers to stomp, ${facts.lasers} timed lasers, ${facts.phases} phase pads that switch platforms${facts.drone ? ', and a drone that hunts the player' : ''}. ${history}
Plan this level. After a game over be gentle, after a win raise the challenge.
Reply as {"hello": greeting about this level, "mission": {"kind": "coins"|"stomps"|"streak", "count": number}, "power": "shield" (absorbs a hit)|"glide" (slow fall while holding jump)|"magnet" (collects nearby coins), "rescue": what you say when giving that power, "keeper": 3 funny or useful lines for a shopkeeper robot, "win": reaction to a win with no numbers, "lose": encouragement after a game over}. Every line at most 12 words.`,
    isPlan,
    { temperature: 0.9 },
  );
  return plan && { ...plan, mission: fitMission(plan.mission, facts) };
}

/** The public model is sometimes busy, so try again while the level lasts. */
async function planWithRetry(facts: Facts, wanted: () => boolean): Promise<Plan | null> {
  for (let attempt = 0; attempt < 4 && wanted(); attempt++) {
    const before = publicWait();
    if (before) await new Promise((resolve) => setTimeout(resolve, before + 100));
    if (!wanted()) return null;
    const plan = await requestPlan(facts);
    if (plan || publicWait() === null) return plan;
  }
  return null;
}

/** One visit to a level, kept across deaths so Bit notices where you struggle. */
interface Visit {
  level: LevelDef;
  plan: Plan;
  live: boolean;
  over: boolean;
  deaths: number[];
}

let visit: Visit | undefined;

/** Continue the visit after a death or restart, or start a new one. */
export function enterLevel(level: LevelDef, onPlan: (plan: Plan) => void): Visit {
  if (visit && visit.level === level && !visit.over) return visit;
  const facts = readFacts(level);
  const current: Visit = {
    level,
    plan: localPlan(facts),
    live: false,
    over: false,
    deaths: [],
  };
  visit = current;
  const isCurrent = () => visit === current && !current.over;
  void planWithRetry(facts, isCurrent).then((plan) => {
    if (!plan || !isCurrent()) return;
    current.plan = plan;
    current.live = true;
    onPlan(plan);
  });
  return current;
}

/** True when the last two deaths happened in the same stretch of the level. */
export function isStuck(deaths: number[]): boolean {
  const [a, b] = deaths.slice(-2);
  return b !== undefined && Math.abs(a - b) < 260;
}

export function outroLine(outcome: string): string {
  const plan = visit?.plan;
  if (!plan) return 'Good run.';
  return outcome === 'gameover' ? plan.lose : plan.win;
}

function clamp(value: number, low: number, high: number): number {
  return Math.round(Math.min(high, Math.max(low, value)));
}
