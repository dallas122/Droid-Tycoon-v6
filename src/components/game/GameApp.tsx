import React, { useState } from "react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { TYPES, VARIANT_LABELS, findDroidDef } from "@/game/catalog";
import { assignJob, astroMission, battleFight, workerBuild, buyOffer, buyUpgrade, claimComeBack, claimDaily, clearBuilds, fuseDroids, reforge, reforgeRequirements, sellDroid, superRebirth, tapBuild, tapCredits } from "@/game/sim";
import { commit, getGame, subscribe } from "@/game/store";
import type { GameState } from "@/game/types";

const VARIANT_COLORS: Record<number, string> = {
  1: "#b7b6ae",
  2: "#f3f1ec",
  3: "#e2a14a",
  4: "#60a5fa",
  5: "#67e8f9",
  6: "#e879f9",
  7: "#a1a1aa",
};

const TYPE_ICONS: Record<string, string> = {
  battle: "/droids/battle.jpg",
  astro: "/droids/astro.jpg",
  building: "/droids/building.jpg",
  striker: "/droids/battle.jpg",
  breacher: "/droids/building.jpg",
  assembler: "/droids/astro.jpg",
};

function VariantTag({ v }: { v: number }) {
  return <span style={{ color: VARIANT_COLORS[v] ?? "#b7b6ae" }}>{VARIANT_LABELS[v] ?? `v${v}`}</span>;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-sm bg-panel p-4">
      <h2 className="mb-3 text-sm uppercase tracking-wider text-mute">{title}</h2>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

export function GameApp() {
  const game = useSyncExternalStore(subscribe, getGame);
  const [tab, setTab] = useState<"yard" | "shop" | "fuse" | "book">("yard");

  if (!game || !game.shop || !game.builds || !game.jobs || !game.goals || !game.daily) {
    return <div className="flex h-dvh items-center justify-center bg-ink text-paper">Loading...</div>;
  }

  return (
    <div className="flex h-dvh flex-col bg-ink text-paper">
      <header className="flex items-center justify-between border-b border-line px-4 py-3" style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top))" }}>
        <span className="font-display text-lg">{game.company}</span>
        <span className="tabular text-sm">{Math.floor(game.credits)} · {game.shards}</span>
      </header>
      <main className="flex-1 overflow-y-auto p-4 pb-32">
        {tab === "yard" && <Yard game={game} onShop={() => setTab("shop")} />}
        {tab === "shop" && <Shop game={game} />}
        {tab === "fuse" && <Fuse game={game} />}
        {tab === "book" && <Book game={game} />}
      </main>
      <nav className="fixed bottom-0 left-0 right-0 flex border-t border-line bg-panel" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {(["yard", "shop", "fuse", "book"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex-1 py-4 text-sm capitalize ${tab === t ? "text-steel" : "text-mute"}`}
          >
            {t}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Yard({ game, onShop }: { game: GameState; onShop: () => void }) {
  return (
    <Card title="Yard">
      {game.event && game.event.left > 0 && (
        <div className="rounded-sm bg-steel px-3 py-2 text-sm text-ink">
          {game.event.kind === "double" ? "Double credits" : "Shard rush"} · {Math.ceil(game.event.left)}s
        </div>
      )}
      {game.combo && game.combo > 1 && <p className="text-sm text-brass">Combo x{game.combo}</p>}
      <div className="flex flex-col gap-2">
        {game.builds.map((b, i) => (
          <button key={i} type="button" onClick={() => commit(tapBuild(getGame()))} className="rounded-sm bg-raised p-3 text-left text-sm">
            <p>Building {b.name}</p>
            <p className="text-xs text-mute">{TYPES[b.type].name} · <VariantTag v={b.variant} /> · {Math.ceil(b.left)}s</p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink">
              <div className="h-full bg-steel" style={{ width: `${Math.max(0, 100 - (b.left / b.total) * 100)}%` }} />
            </div>
          </button>
        ))}
        {game.builds.length === 0 && <p className="text-xs text-faint">No builds</p>}
      </div>
      <div className="flex gap-2">
      <button
        type="button"
        onClick={() => commit(tapCredits(getGame()))}
        className="fixed bottom-20 left-1/2 z-10 -translate-x-1/2 rounded-full bg-steel px-12 py-6 text-lg font-medium text-ink shadow-lg active:scale-95"
      >
        TAP
      </button>
        <Button variant="quiet" onClick={onShop}>Open shop</Button>
      </div>
      {game.jobs.length > 0 && (
        <div className="flex flex-col gap-1">
          {game.jobs.map((j) => (
            <div key={j.id} className="rounded-sm bg-raised px-3 py-2 text-sm">
              {j.title} · {Math.ceil(j.left)}s · {j.pay}
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-4">
        {[
          { title: "Battle", types: ["battle", "striker"] },
          { title: "Astromech", types: ["astro", "assembler"] },
          { title: "Worker", types: ["building", "breacher"] },
        ].map((section) => {
          const list = game.droids.filter((d) => section.types.includes(d.type));
          return (
            <div key={section.title} className="rounded-sm bg-raised p-3">
              <p className="mb-2 text-xs uppercase tracking-wider text-mute">{section.title} · {list.length}</p>
              <div className="flex flex-col gap-2">
                {list.map((d) => {
                  const def = findDroidDef(d.type, d.variant);
                  return (
                    <div key={d.id} className="flex items-center justify-between rounded-sm bg-panel px-3 py-3 text-sm">
                      <span className="flex items-center gap-2">
                        <img src={TYPE_ICONS[d.type] || "/droids/battle.jpg"} alt="" className="h-8 w-8 rounded-sm object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                        <span>{d.name} · <VariantTag v={d.variant} /> · {d.rarity}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-xs text-faint">{def?.output ?? 0}/s</span>
                        {d.duty === "floor" && <button type="button" className="text-xs text-steel" onClick={() => commit(assignJob(getGame(), d.id))}>job</button>}
                        <button type="button" className="text-xs text-rust" onClick={() => commit(sellDroid(getGame(), d.id))}>sell</button>
                      </span>
                    </div>
                  );
                })}
                {list.length === 0 && <p className="text-xs text-faint">None yet</p>}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Shop({ game }: { game: GameState }) {
  const variantBg: Record<number, string> = {
    1: "rgba(183,182,174,0.08)",
    2: "rgba(243,241,236,0.08)",
    3: "rgba(226,161,74,0.12)",
    4: "rgba(96,165,250,0.12)",
    5: "rgba(103,232,249,0.12)",
    6: "rgba(232,121,249,0.12)",
    7: "rgba(161,161,170,0.1)",
  };
  const variantBorder: Record<number, string> = {
    1: "#b7b6ae", 2: "#f3f1ec", 3: "#e2a14a", 4: "#60a5fa", 5: "#67e8f9", 6: "#e879f9", 7: "#a1a1aa",
  };
  return (
    <Card title="Shop">
      <p className="text-sm text-mute">Belt loops continuously</p>
      <div className="relative overflow-hidden">
        <div className="flex gap-3 pb-2" style={{ animation: "belt 20s linear infinite" }}>
          {[...game.shop.offers, ...game.shop.offers].map((offer, i) => {
            const def = findDroidDef(offer.type, offer.variant);
            return (
              <div
                key={`${offer.id}-${i}`}
                className="flex min-w-[160px] shrink-0 flex-col gap-2 rounded-sm p-3"
                style={{
                  background: variantBg[offer.variant] ?? "rgba(255,255,255,0.05)",
                  borderLeft: `4px solid ${variantBorder[offer.variant] ?? "#b7b6ae"}`,
                }}
              >
                <img src={TYPE_ICONS[offer.type] || "/droids/battle.jpg"} alt="" className="h-12 w-12 rounded-sm object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                <span className="text-sm font-medium">{TYPES[offer.type].name}</span>
                <span className="text-sm">{def?.name}</span>
                <span className="text-xs"><VariantTag v={offer.variant} /> · {offer.rarity}</span>
                <Button size="sm" disabled={game.credits < offer.price || (game.builds?.length ?? 0) >= (game.upgrades?.slots ?? 2)} onClick={() => commit(buyOffer(getGame(), offer.id))}>
                  {offer.price}
                </Button>
              </div>
            );
          })}
        </div>
      </div>
      <style>{`@keyframes belt { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }`}</style>
    </Card>
  );
}
function Fuse({ game }: { game: GameState }) {
  const [slotA, setSlotA] = useState<string | null>(null);
  const [slotB, setSlotB] = useState<string | null>(null);
  const a = game.droids.find((d) => d.id === slotA);
  const b = game.droids.find((d) => d.id === slotB);
  const cost = a ? 50 * a.variant : 0;
  const canFuse = a && b && a.variant === b.variant && a.variant < 5 && game.credits >= cost && game.builds.length < (game.upgrades?.slots ?? 2);
  return (
    <Card title="Fuse">
      <p className="text-sm text-mute">Drag two droids of the same variant into the slots, then start the fusion.</p>
      <div className="flex gap-3">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { const id = e.dataTransfer.getData("text"); if (id) setSlotA(id); }}
          className="flex-1 rounded-sm border border-dashed border-line bg-raised p-4 text-center text-sm"
        >
          {a ? <>{a.name}<br /><VariantTag v={a.variant} /></> : "Drop droid A"}
        </div>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { const id = e.dataTransfer.getData("text"); if (id) setSlotB(id); }}
          className="flex-1 rounded-sm border border-dashed border-line bg-raised p-4 text-center text-sm"
        >
          {b ? <>{b.name}<br /><VariantTag v={b.variant} /></> : "Drop droid B"}
        </div>
      </div>
      <Button
        variant="primary"
        disabled={!canFuse}
        onClick={() => {
          if (slotA && slotB) {
            commit(fuseDroids(getGame(), slotA, slotB));
            setSlotA(null);
            setSlotB(null);
          }
        }}
      >
        Fuse · {cost} credits
      </Button>
      <div className="flex flex-col gap-2">
        {game.droids.map((d) => (
          <div
            key={d.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text", d.id)}
            className="rounded-sm bg-raised px-3 py-3 text-sm"
          >
            {d.name} · <VariantTag v={d.variant} /> · {d.rarity}
          </div>
        ))}
      </div>
    </Card>
  );
}

function Book({ game }: { game: GameState }) {
  const req = reforgeRequirements(game);
  return (
    <Card title="Book">
      <p className="text-sm text-mute">{game.shards} shards · streak {game.daily.streak} · rebirth {game.rebirth}</p>
      <p className="text-sm text-paper">{req.text}</p>
      <p className="text-sm text-mute">Have {req.have.length} / {req.need.length} · {Math.floor(game.credits)} / {req.creditNeed} credits</p>
      <Button size="sm" disabled={game.daily.done} onClick={() => commit(claimDaily(getGame()))}>
        Daily · {2 + game.daily.streak} shards
      </Button>
      {(["tap", "money", "shop", "slots"] as const).map((kind) => {
        const level = game.upgrades[kind];
        const cost = 3 + level * 4;
        return (
          <Button key={kind} size="sm" disabled={game.shards < cost} onClick={() => commit(buyUpgrade(getGame(), kind))}>
            {kind} lv{level} · {cost} shards
          </Button>
        );
      })}
      <Button variant="danger" onClick={() => commit(reforge(getGame()))}>Rebirth</Button>
      <Button variant="danger" disabled={game.rebirth < 8} onClick={() => commit(superRebirth(getGame()))}>Super Rebirth</Button>
    </Card>
  );
}
