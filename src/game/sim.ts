import type { GameState, TypeId, Variant, Rarity, Droid } from "./types";
import { ALL_DROIDS, findDroidDef, SHOP_ODDS, SHOP_OFFERS } from "./catalog";

export function createGame(seed: number, company = "Helix Yard"): GameState {
  const s: GameState = {
    version: 3,
    company,
    seed,
    rng: seed,
    serial: 1,
    seenIntro: false,
    credits: 200,
    shards: 0,
    archive: 0,
    rebirth: 0,
    tick: 0,
    speed: 1,
    sound: true,
    droids: [],
    shop: { offers: [], nextRefresh: 0 },
    build: null,
    builds: [],
    upgrades: { tap: 0, money: 0, shop: 0, slots: 2 },
    seen: [],
    daily: { day: "", done: false, streak: 0 },
    jobs: [],
    goals: [
      { id: "g1", text: "Own 3 droids", met: false },
      { id: "g2", text: "Reach 500 credits", met: false },
    ],
    offlineCap: 4 * 3600,
    comeBack: 0,
    event: null,
    combo: 0,
    maxDroids: 8,
    rebirthNeed: [],
    lastWall: Date.now(),
    lesson: 0,
  };
  addDroid(s, "battle", 1);
  fillShop(s);
  return s;
}

function rand(s: GameState) {
  s.rng = (s.rng * 1664525 + 1013904223) >>> 0;
  return s.rng / 2 ** 32;
}

function addDroid(s: GameState, type: TypeId, variant: Variant, name?: string) {
  const def = findDroidDef(type, variant);
  s.droids.push({
    id: `d${s.serial++}`,
    name: name ?? def?.name ?? "Frame",
    type,
    variant,
    rarity: def?.rarity ?? "common",
    condition: 100,
    duty: "floor",
    jobId: null,
  });
}

export function lineRates(s: GameState) {
  let c = 0;
  for (const d of s.droids) {
    if (d.duty !== "floor") continue;
    const def = findDroidDef(d.type, d.variant);
    c += (def?.output ?? 5) * 0.25;
  }
  c *= 1 + (s.upgrades?.money ?? 0) * 0.05;
  c *= 1 + (s.archive ?? 0) * 0.03;
  return c;
}

function fillShop(s: GameState) {
  while (s.shop.offers.length < SHOP_OFFERS) {
    const r = rand(s);
    let rarity: Rarity = "common";
    let acc = 0;
    for (const [rar, odds] of Object.entries(SHOP_ODDS) as [Rarity, number][]) {
      acc += odds;
      if (r <= acc) { rarity = rar; break; }
    }
    const pool = ALL_DROIDS.filter((d) => d.rarity === rarity);
    const def = pool[Math.floor(rand(s) * pool.length)]!;
    s.shop.offers.push({ id: `o${s.serial++}`, type: def.type, variant: def.variant, rarity: def.rarity, price: def.price });
  }
}

export function buyOffer(prev: GameState, offerId: string): GameState {
  const s = structuredClone(prev);
  const offer = s.shop.offers.find((o) => o.id === offerId);
  if (!offer || s.credits < offer.price || s.builds.length >= 3 || s.droids.length + s.builds.length >= (s.maxDroids ?? 8)) return prev;
  s.credits -= offer.price;
  const def = findDroidDef(offer.type, offer.variant);
  const total = 10 + offer.variant * 5;
  s.builds.push({ type: offer.type, variant: offer.variant, rarity: offer.rarity, name: def?.name ?? "Frame", left: total, total, section: "battle" });
  s.shop.offers = s.shop.offers.filter((o) => o.id !== offerId);
  fillShop(s);
  return s;
}

export function tapBuild(prev: GameState): GameState {
  const s = structuredClone(prev);
  if (s.builds.length === 0) return prev;
  for (const b of s.builds) b.left = Math.max(0, b.left - 2);
  return s;
}

export function clearBuilds(prev: GameState): GameState {
  const s = structuredClone(prev);
  s.builds = [];
  return s;
}

export function tapCredits(prev: GameState): GameState {
  const s = structuredClone(prev);
  s.credits += 1 + Math.floor(s.droids.length * 0.5);
  return s;
}

export function sellDroid(prev: GameState, id: string): GameState {
  const s = structuredClone(prev);
  const d = s.droids.find((x) => x.id === id);
  if (!d) return prev;
  const def = findDroidDef(d.type, d.variant);
  s.credits += Math.floor((def?.price ?? 50) * 0.4);
  s.droids = s.droids.filter((x) => x.id !== id);
  return s;
}

export function fuseDroids(prev: GameState, idA: string, idB: string): GameState {
  const s = structuredClone(prev);
  const a = s.droids.find((d) => d.id === idA);
  const b = s.droids.find((d) => d.id === idB);
  const cost = 50 * (a?.variant ?? 1);
  const slots = s.upgrades?.slots ?? 2;
  if (!a || !b || a.id === b.id || a.variant !== b.variant || a.variant >= 5 || s.credits < cost || s.builds.length >= slots) return prev;
  s.credits -= cost;
  const nextVariant = (a.variant + 1) as Variant;
  let nextType = a.type;
  if (a.type !== b.type) {
    const map: Record<string, TypeId> = { "battle+astro": "striker", "battle+building": "breacher", "astro+building": "assembler" };
    nextType = map[[a.type, b.type].sort().join("+")] ?? a.type;
  }
  s.droids = s.droids.filter((d) => d.id !== a.id && d.id !== b.id);
  const def = findDroidDef(nextType, nextVariant);
  const total = 10 + nextVariant * 5;
  s.builds.push({ type: nextType, variant: nextVariant, rarity: def?.rarity ?? "common", name: def?.name ?? "Frame", left: total, total });
  return s;
}

export function buyUpgrade(prev: GameState, kind: "tap" | "money" | "shop" | "slots"): GameState {
  const s = structuredClone(prev);
  const level = s.upgrades[kind] ?? 0;
  const cost = 3 + level * 4;
  if (s.shards < cost) return prev;
  s.shards -= cost;
  s.upgrades[kind] = level + 1;
  return s;
}

export function claimDaily(prev: GameState): GameState {
  const s = structuredClone(prev);
  const today = new Date().toISOString().slice(0, 10);
  if (s.daily.day === today && s.daily.done) return prev;
  if (s.daily.day !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    s.daily.streak = s.daily.day === yesterday ? s.daily.streak + 1 : 1;
    s.daily.day = today;
  }
  s.shards += 2 + s.daily.streak;
  s.daily.done = true;
  return s;
}

export function assignJob(prev: GameState, droidId: string): GameState {
  const s = structuredClone(prev);
  const d = s.droids.find((x) => x.id === droidId);
  if (!d || d.duty !== "floor" || s.jobs.length >= 2) return prev;
  d.duty = "job";
  const roles: Record<string, { title: string; base: number; shard: number }> = {
    battle: { title: "Patrol", base: 50, shard: 0.2 },
    striker: { title: "Strike", base: 60, shard: 0.25 },
    astro: { title: "Navigate", base: 45, shard: 0.3 },
    assembler: { title: "Repair", base: 55, shard: 0.35 },
    building: { title: "Construct", base: 40, shard: 0.15 },
    breacher: { title: "Breach", base: 70, shard: 0.4 },
  };
  const role = roles[d.type] ?? { title: "Contract", base: 50, shard: 0.2 };
  const pay = role.base + Math.floor(Math.random() * 40);
  const shardChance = role.shard;
  const failChance = 0.15 + (d.variant === 1 ? 0.1 : 0);
  s.jobs.push({ id: `j${s.serial++}`, title: role.title, left: 20, pay, assigned: [droidId], shardChance, failChance });
  return s;
}

function rollRebirthNeed(s: GameState) {
  const steps = [
    ["common", "common", "common"],
    ["common", "common", "uncommon"],
    ["common", "uncommon", "uncommon"],
    ["uncommon", "uncommon", "uncommon"],
    ["uncommon", "uncommon", "rare"],
    ["uncommon", "rare", "rare"],
    ["rare", "rare", "rare"],
    ["rare", "rare", "epic"],
    ["rare", "epic", "epic"],
    ["epic", "epic", "epic"],
    ["epic", "epic", "legendary"],
  ];
  const step = steps[Math.min(s.rebirth, steps.length - 1)];
  const need: string[] = [];
  for (const rar of step) {
    const pool = ALL_DROIDS.filter((d) => d.rarity === rar && !need.includes(d.name));
    if (pool.length) need.push(pool[Math.floor(rand(s) * pool.length)]!.name);
  }
  s.rebirthNeed = need;
}

export function reforgeRequirements(s: GameState) {
  if (!s.rebirthNeed || s.rebirthNeed.length === 0) rollRebirthNeed(s);
  const need = s.rebirthNeed;
  const have = need.filter((name) => s.droids.some((d) => d.name === name));
  const creditNeed = Math.floor(500 * Math.pow(4.8, s.rebirth));
  const met = have.length === need.length && need.length > 0 && s.credits >= creditNeed;
  return { need, have, met, creditNeed, text: `Need: ${need.join(", ")} and ${creditNeed} credits` };
}

export function reforge(prev: GameState): GameState {
  const req = reforgeRequirements(prev);
  if (!req.met) return prev;
  const s = createGame(prev.seed, prev.company);
  s.rebirth = prev.rebirth + 1;
  rollRebirthNeed(s);
  s.maxDroids = (prev.maxDroids ?? 8) + 2;
  s.shards = prev.shards + 5 + prev.rebirth * 2;
  s.upgrades = { ...prev.upgrades, slots: (prev.upgrades?.slots ?? 2) + 1 };
  s.seenIntro = true;
  return s;
}

export function superRebirth(prev: GameState): GameState {
  if (prev.rebirth < 8) return prev;
  const s = createGame(prev.seed, prev.company);
  s.archive = prev.archive + 1;
  s.rebirth = 0;
  s.shards = prev.shards + 20;
  s.upgrades = prev.upgrades;
  s.seenIntro = true;
  return s;
}

export function step(prev: GameState, dt: number): GameState {
  const s = structuredClone(prev);
  s.tick += dt;
  s.credits += lineRates(s) * dt;
  if (s.builds) {
    for (const b of s.builds) {
      b.left = Math.max(0, (b.left ?? 0) - dt);
      if (b.left <= 0) addDroid(s, b.type, b.variant, b.name);
    }
    s.builds = s.builds.filter((b) => b.left > 0);
  }
  if (s.jobs) {
    for (const j of s.jobs) {
      j.left = Math.max(0, (j.left ?? 0) - dt);
      if (j.left <= 0) {
        const failed = Math.random() < (j.failChance ?? 0.15);
        if (!failed) {
          s.credits += j.pay ?? 0;
          if (Math.random() < (j.shardChance ?? 0.2)) s.shards += 1;
        }
        for (const id of j.assigned ?? []) {
          const d = s.droids.find((x) => x.id === id);
          if (d) d.duty = "floor";
        }
      }
    }
    s.jobs = s.jobs.filter((j) => j.left > 0);
  }
  if (s.goals && s.goals[0]) s.goals[0].met = s.droids.length >= 3;
  if (s.goals && s.goals[1]) s.goals[1].met = s.credits >= 500;
  if (s.event && typeof s.event.left === "number") {
    s.event.left -= dt;
    if (s.event.left <= 0) s.event = null;
  } else {
    s.event = null;
  }
  if (!s.shop.offers || s.shop.offers.length < 4) fillShop(s);
  return s;
}

export function applyOffline(prev: GameState, seconds: number): GameState {
  const s = structuredClone(prev);
  const capped = Math.min(seconds, s.offlineCap);
  if (capped > 5) s.credits += lineRates(s) * capped * 0.5;
  s.lastWall = Date.now();
  return s;
}
