import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { BookOpen, Crosshair, X, Zap } from "lucide-react";

import sprayA1 from "@/assets/jsr-spray-1.mp3.asset.json";
import sprayA2 from "@/assets/jsr-spray-2.mp3.asset.json";
import sprayA3 from "@/assets/jsr-spray-3.mp3.asset.json";
import sprayA4 from "@/assets/jsr-spray-4.mp3.asset.json";
import successA from "@/assets/jsr-success.mp3.asset.json";
import cancelA from "@/assets/jsr-cancel.mp3.asset.json";
import { freshArcadeChips, isLongSurge, targetOutcome, wagerBand, type TargetSurge } from "@/lib/arcade-chips";
import { assetUrl } from "@/lib/asset-url";
import { CabinetSprite, JackpotSparks, ReelFace } from "@/components/CabinetSprite";
import { BossPortrait, CampaignMenu, CampaignForecast } from "@/components/CampaignPanels";
import { CAMPAIGNS, CAMPAIGN_JACKPOT_RATE, CAMPAIGN_LOSS_RATE, FINAL_ROUND, INITIAL_STYLE, WAGER_BANDS, campaignMultiplier, campaignSpin, getEncounter, metCampaignGoal, nextEncounter, type CampaignId, type CampaignStyle, type HouseRule } from "@/lib/campaigns";
import { BeatChallenge } from "@/components/BeatChallenge";
import { MusicPlayer } from "@/components/MusicPlayer";

function ChipFace({ id, name }: { id: AbilityId; name: string }) {
  return (
    <>
      <CabinetSprite frame={id} className="chip-art" />
      <span className="chip-name">{name}</span>
    </>
  );
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JACKPOT LEVERS — Pixel Slot Roguelike" },
      { name: "description", content: "A Balatro-inspired pixel slot machine roguelike. Pull levers, hit jackpots, buy chips, beat the goal." },
      { property: "og:title", content: "JACKPOT LEVERS" },
      { property: "og:description", content: "Pixel slot machine roguelike. Spin, win, upgrade." },
    ],
  }),
  component: GamePage,
});

// ---------- Types ----------
type AbilityId =
  | "ringer"
  | "idle"
  | "winitall"
  | "ante"
  | "minceraft"
  | "invincible"
  | "determination"
  | "indiecross"
  | "ihatethis"
  | "bite"
  | "basics"
  | "hallucination"
  | "winnerstayson"
  | "playinggod"
  | "overwrite"
  | "quantum"
  | "inkingmistake"
  | "finale"
  | "reset"
  | "refraction"
  | "strawberry"
  | "honk"
  | "rhythm"
  | "rock"
  | "nohit"
  | "wild"
  | "bones"
  | "lap"
  | "style"
  | "encore"
  | "orbital";


interface Ability {
  id: AbilityId;
  name: string;
  description: string;
  quote: string;
  color: string;
  kind: "passive" | "surge";
  rarity?: "mythical";
  cost?: number;
  reference?: string;
}

const ABILITIES: Ability[] = [
  { id: "ringer",       name: "Ringer Strike Twice", description: "Each jackpot raises your jackpot chance by 5% (this run)", quote: "WOWWOWOWOWO", color: "var(--neon-pink)", kind: "passive" },
  { id: "idle",         name: "Idle Death Gambler",  description: "After a jackpot, 1 round of protection: losses cut by 50%", quote: "I use skill to create my LUCK", color: "var(--neon-cyan)", kind: "passive" },
  { id: "winitall",     name: "Win It All, Lose It All", description: "Triple the multiplier above 1×, but losing spins cost 5× the wager", quote: "99% of gamblers quit before they lose", color: "var(--neon-red)", kind: "passive" },
  { id: "ante",         name: "Up the Ante",         description: "Take 5% less damage on losing spins", quote: "Womp Womp", color: "var(--neon-yellow)", kind: "passive" },
  { id: "minceraft",    name: "Minceraft",           description: "Pick one number each round; it rolls 15% more often on every reel", quote: "Try to control your own destiny?", color: "var(--neon-green)", kind: "passive" },
  { id: "invincible",   name: "Invincible",          description: "1% chance to cancel a loss", quote: "I'm [TITLE CARD]", color: "var(--neon-purple)", kind: "passive" },
  { id: "determination",name: "Determination",       description: "If you go broke, revive ONCE with $100", quote: "Don't Fail Me", color: "var(--neon-cyan)", kind: "passive" },
  { id: "indiecross",   name: "Indie Cross",         description: "After a spin, save one reel's number to lock onto the next spin", quote: "Hey, is that sans-", color: "var(--neon-purple)", kind: "passive" },
  { id: "ihatethis",    name: "I Hate This Game",    description: "Near miss (two reels matching)? You lose nothing", quote: "W)IDAOIDPJAPWODIJ", color: "var(--neon-pink)", kind: "passive" },
  // ---- Surge Abilities (one use per round) ----
  { id: "bite",          name: "Join Us For A Bite", description: "From any reel, choose one number to Bite — that reel rerolls and the spin re-settles", quote: "Freddah Fazbah", color: "var(--neon-pink)", kind: "surge" },
  { id: "basics",        name: "Basics In Behavior", description: "Solve a math problem to triple winnings and cut losses to one third this round", quote: "Don't eat ### in the halls!!!", color: "var(--neon-green)", kind: "surge" },
  { id: "hallucination", name: "Hallucination",      description: "Lower the minimum wager to $10 for one spin, up to twice per round", quote: "Less is more?", color: "var(--neon-purple)", kind: "surge" },
  // ---- MYTHICAL Passives (50¢, rare) ----
  { id: "winnerstayson", name: "Winner Stays On",    description: "Each jackpot has a 35% chance to add a reel, up to 5 extra — each adds another copy of the jackpot bonus, and a loss wipes them out", quote: "CR7", color: "var(--neon-yellow)", kind: "passive", rarity: "mythical", cost: 50 },
  { id: "playinggod",    name: "Playing God",        description: "Pick a reel and a digit to earn +1 credit whenever they match", quote: "Polyphia", color: "var(--neon-cyan)", kind: "passive", rarity: "mythical", cost: 50 },
  // ---- MYTHICAL Surges (50¢, rare) ----
  { id: "overwrite",     name: "Overwrite",          description: "Manipulate the game: shift money ±5%, disable one slot for next spin, or shift the goal ±20%", quote: "My game, my rules", color: "var(--neon-purple)", kind: "surge", rarity: "mythical", cost: 50 },
  { id: "quantum",       name: "Quantum Immortality",description: "Preview three outcomes and choose one — if all three win, the chosen payout is quadrupled", quote: "I exist everywhere, all at once", color: "var(--neon-cyan)", kind: "surge", rarity: "mythical", cost: 50 },
  { id: "inkingmistake", name: "Inking Mistake",     description: "Pick a dye to borrow a random unowned chip for the rest of the round", quote: "You got lost", color: "var(--neon-purple)", kind: "surge", rarity: "mythical", cost: 50 },
  { id: "finale",        name: "Finale",             description: "Refresh the cooldowns of your other surge chips, excluding once-per-run use", quote: "WOPOOO", color: "var(--neon-yellow)", kind: "surge", rarity: "mythical", cost: 50 },
  { id: "reset",         name: "Reset",              description: "Undo your last action — restoring money, credits, and refreshing any ability used", quote: "Maybe it's time", color: "var(--neon-yellow)", kind: "surge", rarity: "mythical", cost: 50 },
  // ---- Regular passive (added) ----
  { id: "refraction",    name: "Refraction",         description: "Each reel, one stat (luck, payout, credits, cashback, wager refund) gets a random buff", quote: "Can't be too random huh,", color: "var(--neon-cyan)", kind: "passive" },
  { id: "strawberry", name: "Strawberry Route", kind: "passive", color: "var(--neon-red)", reference: "Celeste", description: "Land a 2 on three separate spins this round for +2 credits (once per round)", quote: "There was a perfectly good path down there" },
  { id: "honk", name: "Honk If You’re Broke", kind: "passive", color: "var(--neon-yellow)", reference: "Untitled Goose Game", description: "Clear a round with 3 credits or fewer before its reward and your first shop refresh costs 1 credit", quote: "The goose has acquired a coupon — do not ask how" },
  { id: "rhythm", name: "Friday Night Perfect", kind: "surge", color: "var(--neon-pink)", reference: "Friday Night Funkin’ / Newgrounds", description: "Hit all four beats and your next win this round pays 25% extra", quote: "Beep bop, pay up" },
  { id: "rock", name: "Rock and Stone", kind: "passive", color: "var(--neon-yellow)", reference: "Deep Rock Galactic", description: "Finish a round with at least 110% of its goal to earn 2 extra credits", quote: "Management said stop digging — we found another vein" },
  { id: "nohit", name: "No Hit, No Clip", kind: "passive", color: "var(--neon-cyan)", reference: "Hollow Knight no-hit runs", description: "The second of two consecutive wins pays 30% extra — each win counts toward one pair", quote: "Chat, clip that — my hands are shaking" },
  { id: "wild", name: "REEL IS WILD", kind: "surge", rarity: "mythical", cost: 50, color: "var(--neon-yellow)", reference: "Baba Is You", description: "Choose one wild reel for your next spin — if it completes a jackpot, that jackpot pays half", quote: "THE HOUSE IS CONFUSED" },
  { id: "bones", name: "The Bone Ledger", kind: "passive", rarity: "mythical", cost: 50, color: "var(--neon-purple)", reference: "Inscryption", description: "Bank 1 Bone per losing spin, up to 5 — your next jackpot spends them for +15% payout each", quote: "A loss is still worth something at this table" },
  { id: "lap", name: "Lap Two", kind: "surge", rarity: "mythical", cost: 50, color: "var(--neon-red)", reference: "Pizza Tower / Lap 3 mods", description: "After clearing a goal, take three overtime spins — win any for +6 credits, or lose the round reward", quote: "The exit was right there, by the way" },
  { id: "style", name: "S-Rank or Bust", kind: "passive", rarity: "mythical", cost: 50, color: "var(--neon-red)", reference: "ULTRAKILL", description: "Win with wagers below 10%, from 10% to under 25%, and at least 25% of your balance — your next jackpot pays double (once per round)", quote: "Same trick again? The style meter saw that" },
  { id: "encore", name: "Encore, Encore", kind: "surge", rarity: "mythical", cost: 50, color: "var(--neon-cyan)", reference: "Rhythm Doctor", description: "Arm your next spin — a win plays a free bonus spin with half payout and no loss", quote: "The patient requested one more beat" },
  { id: "orbital", name: "Orbital Strike", kind: "surge", rarity: "mythical", cost: 50, color: "var(--neon-green)", reference: "Unstable SMP", description: "Mark a digit — two matches turn the active reels into a jackpot, one fizzles, and zero costs twice the wager", quote: "You should’ve looked up" },
];


const CHIP_BY_ID = Object.fromEntries(ABILITIES.map(chip => [chip.id, chip])) as Record<AbilityId, Ability>;

function surgeTiming(id: AbilityId) {
  if (isLongSurge(id)) return "One spin every 3 rounds";
  if (id === "lap") return "Available once per run after a goal";
  if (id === "finale") return "Once every 5 rounds";
  if (id === "hallucination") return "Two single-spin uses per round";
  return "Once per round";
}

// ---------- Combos ----------
type ComboId = "invdet" | "creative" | "deadringer" | "upthegame" | "disciplined" | "probablyhigh" | "underverse";
interface Combo {
  id: ComboId;
  name: string;
  parts: [AbilityId, AbilityId];
  flavor: string;
  description: string;
  surgeCombo?: boolean;
}
const COMBOS: Combo[] = [
  {
    id: "invdet",
    name: "Invincible Determination",
    parts: ["invincible", "determination"],
    flavor: "INVINCIBLE DETERMINATION!!",
    description: "Revive with $500 instead of $100",
  },
  {
    id: "creative",
    name: "The Creative Mode",
    parts: ["minceraft", "indiecross"],
    flavor: "CREATIVE MODE ENGAGED",
    description: "Jackpot on your Minceraft digit → earnings 2x'd on top of multiplier",
  },
  {
    id: "deadringer",
    name: "Dead Ringer",
    parts: ["determination", "ringer"],
    flavor: "DEAD RINGER! +1 LIFE",
    description: "Every jackpot grants +1 extra life (max 3; revive with $100 each)",
  },
  {
    id: "upthegame",
    name: "Up the GAME",
    parts: ["ante", "winitall"],
    flavor: "UP THE GAME!!",
    description: "On loss: 15% chance to reduce loss by 90%",
  },
  {
    id: "disciplined",
    name: "Disciplined",
    parts: ["ante", "basics"],
    flavor: "Im SoRrY tEaCh I'm BaD aT mAtH",
    description: "Basics In Behavior: you get 2 chances to solve your problem instead of 1",
    surgeCombo: true,
  },
  {
    id: "probablyhigh",
    name: "Probably High",
    parts: ["hallucination", "idle"],
    flavor: "wait what was I doing again",
    description: "When a reel loses while Hallucination is active, gain +5% protection (loss reduced)",
    surgeCombo: true,
  },
  {
    id: "underverse",
    name: "Underverse",
    parts: ["inkingmistake", "overwrite"],
    flavor: "This is the Underverse",
    description: "Once both Inking Mistake and Overwrite are activated, the next 3 reels nullify all negative effects",
    surgeCombo: true,
  },
];

// Special combo overrides (exact reel sequence). Returned mult is paid as wager * mult.
interface SpecialCombo { mult: number; flavor: string; tier: "sick" | "good" | "ok"; label: string; }
function specialCombo(final: number[]): SpecialCombo | null {
  const key = final.join("");
  if (key === "777") return { mult: 3.0,  flavor: "I JUST HIT THE JACKPOTT", tier: "sick", label: "777" };
  if (key === "666") return { mult: 1.66, flavor: "Ultrakill??",              tier: "sick", label: "666" };
  if (key === "670") return { mult: 1.67, flavor: "67 WOOOOO",                tier: "sick", label: "670" };
  return null;
}

const MIN_WAGER = 100;
const HALLUCINATION_MIN_WAGER = 10;
const STARTING_MONEY = 1000;

// ---------- Bosses ----------
type BossId = HouseRule;
interface Boss {
  id: BossId;
  name: string;
  description: string;
  color: string;
}
const BOSSES: Boss[] = [
  { id: "devils_gambit",     name: "Devil's Gambit",     description: "Each non-jackpot spin reduces your jackpot chance by 5% (round only)", color: "var(--neon-red)" },
  { id: "last_reel",         name: "Last Reel",          description: "You get a maximum of 10 spins this round",                              color: "var(--neon-yellow)" },
  { id: "chip_shop",         name: "Chip Shop",          description: "You cannot buy any chips this round",                                   color: "var(--neon-cyan)" },
  { id: "deathly_addiction", name: "Deathly Addiction",  description: "Minimum wager is $300 this round",                                      color: "var(--neon-pink)" },
  { id: "defunct",           name: "Defunct",            description: "One of your abilities is disabled for the round",                       color: "var(--neon-purple)" },
  { id: "high_roller",       name: "High Roller",        description: "Losses are increased by 25% this round",                                color: "var(--neon-red)" },
  { id: "greedy_house",      name: "Greedy House",       description: "Goal increased by 25% this round",                                      color: "var(--neon-green)" },
];
function bossById(id: BossId): Boss { return BOSSES.find(b => b.id === id)!; }


// ---------- Math problems for Basics In Behavior ----------
interface MathProblem { q: string; a: number; }
const MATH_PROBLEMS: MathProblem[] = [
  { q: "Solve for x:   3x + 7 = 22", a: 5 },
  { q: "Solve for x:   2(x - 4) = 10", a: 9 },
  { q: "Solve for x:   5x - 12 = 3x + 8", a: 10 },
  { q: "What is the slope of   y = 4x - 9 ?", a: 4 },
  { q: "Evaluate:   (-3)^2 + 4 * 2", a: 17 },
  { q: "Simplify:   sqrt(144) + sqrt(25)", a: 17 },
  { q: "Factor and solve:   x^2 - 5x + 6 = 0   (smaller root)", a: 2 },
  { q: "Factor and solve:   x^2 - 5x + 6 = 0   (larger root)", a: 3 },
  { q: "If f(x) = 2x + 3, what is f(7) ?", a: 17 },
  { q: "Sum of interior angles of a hexagon (degrees)?", a: 720 },
  { q: "What is 15% of 240?", a: 36 },
  { q: "log base 2 of 32 = ?", a: 5 },
  { q: "Solve:   |2x - 6| = 4   (smaller solution)", a: 1 },
  { q: "If sin(θ) = 0 and 0 ≤ θ < 360°, smallest θ > 0 (degrees)?", a: 180 },
  { q: "Derivative of x^3 at x = 2?", a: 12 },
];
function pickMathProblem(): MathProblem {
  return MATH_PROBLEMS[Math.floor(Math.random() * MATH_PROBLEMS.length)];
}

// ---------- Helpers ----------
function rng(min: number, max: number) { return Math.floor(Math.random() * (max - min + 1)) + min; }

function rollWeightedDigit(boostedDigit: number | null, boostPct: number): number {
  const extraWeight = boostedDigit === null ? 0 : boostPct / 100;
  const roll = Math.random() * (10 + extraWeight);
  return roll < 10 ? Math.floor(roll) : boostedDigit ?? 9;
}

function fmt(n: number) {
  return "$" + Math.floor(n).toLocaleString("en-US");
}

// ---------- Audio ----------
const SPRAYS = [sprayA1.url, sprayA2.url, sprayA3.url, sprayA4.url];

function useSfx() {
  const cache = useRef<Map<string, HTMLAudioElement[]>>(new Map());
  function play(url: string, volume = 0.7) {
    if (typeof window === "undefined") return;
    let pool = cache.current.get(url);
    if (!pool) {
      pool = Array.from({ length: 4 }, () => {
        const a = new Audio(assetUrl(url));
        a.preload = "auto";
        return a;
      });
      cache.current.set(url, pool);
    }
    const a = pool.find((x) => x.paused || x.ended) ?? pool[0];
    try {
      a.currentTime = 0;
      a.volume = volume;
      void a.play().catch(() => {});
    } catch { /* ignore */ }
  }
  return {
    spray: (n: number) => play(SPRAYS[Math.min(SPRAYS.length - 1, Math.max(0, n))]),
    success: () => play(successA.url, 0.8),
    cancel: () => play(cancelA.url, 0.6),
  };
}

// ---------- Game phases ----------
type Phase = "play" | "cleared" | "shop" | "lap" | "lost" | "victory";

interface RoundState {
  level: number;
  multiplier: number;
  roundStartMoney: number;
  goal: number;
}

function newRound(level: number, money: number, campaign: CampaignId | null = null): RoundState {
  const lo = Math.min(level, 100);
  const hi = Math.min(level * 5 + 4, 100);
  const multiplier = campaign ? campaignMultiplier(level) : rng(lo, hi);
  return {
    level,
    multiplier,
    roundStartMoney: money,
    goal: Math.floor(money * (1 + multiplier / 10)),
  };
}

const FLAVOR = {
  sick: ["SICKKK!!", "JACKPOT KING!", "INSANE LUCK", "RINGER DING DING", "WOWWOWOWO", "CHIP COLLECTOR!!"],
  good: ["NICE!", "CHA-CHING", "JACKPOT!", "PAY UP, HOUSE", "BIG SPIN!", "LUCKY 7s!"],
  ok:   ["lil bit", "barely!", "okay okay", "scraping by", "we'll take it"],
  bad:  ["MISS!", "OOF.", "WOMP WOMP", "skill issue", "the house wins", "RIP wallet"],
  miss: ["BANKRUPTCY INCOMING", "tragic.", "house always wins", "DEAD ON ARRIVAL", "L + ratio"],
};
function shuffle<T>(arr: readonly T[]) {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }

function flavorPick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

// ---------- Combo flyer animation ----------
interface ComboFlyer {
  key: number;
  abilityId: AbilityId;
  color: string;
  dx: number;
  dy: number;
  delay: number;
}
interface ComboFlash {
  key: number;
  color: string;
  delay: number;
}

export function GamePage() {
  const sfx = useSfx();

  const [money, setMoney] = useState(STARTING_MONEY);
  const [credits, setCredits] = useState(0);
  const [wager, setWager] = useState(100);
  const [reels, setReels] = useState<number[]>([0, 0, 0]);
  const [spinning, setSpinning] = useState(false);
  const spinTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const transitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const spinLock = useRef(false);
  useEffect(() => () => {
    if (spinTimer.current !== null) clearInterval(spinTimer.current);
    if (transitionTimer.current !== null) clearTimeout(transitionTimer.current);
  }, []);
  const [arcade, setArcade] = useState(freshArcadeChips);
  const [targetPicker, setTargetPicker] = useState<TargetSurge | null>(null);
  const [rhythmOpen, setRhythmOpen] = useState(false);
  const finishRhythm = useCallback((perfect: boolean) => {
    setRhythmOpen(false);
    if (perfect) setArcade(a => ({ ...a, rhythm: true }));
    setLog(log => [{
      id: Date.now(),
      text: perfect ? "PERFECT! Next win pays +25%" : "BEAT MISSED · No boost",
      kind: perfect ? "good" as const : "info" as const,
    }, ...log].slice(0, 8));
  }, []);
  const [lapReward, setLapReward] = useState(0);
  const [shopEntryCredits, setShopEntryCredits] = useState<number | null>(null);
  const [strikeFlash, setStrikeFlash] = useState(0);
  const [phase, setPhase] = useState<Phase>("play");
  const [campaign, setCampaign] = useState<CampaignId | null>(null);
  const [showCampaignMenu, setShowCampaignMenu] = useState(false);
  const [campaignStyle, setCampaignStyle] = useState(INITIAL_STYLE);
  const [sacrificeChoices, setSacrificeChoices] = useState<AbilityId[]>([]);
  const [loadout, setLoadout] = useState<AbilityId[]>([]);
  const [deadlineLoss, setDeadlineLoss] = useState(false);
  const [round, setRound] = useState<RoundState>({
    level: 1,
    multiplier: 4,
    roundStartMoney: STARTING_MONEY,
    goal: Math.floor(STARTING_MONEY * (1 + 4 / 10)),
  });
  const encounter = getEncounter(campaign, round.level);
  const finaleFight = Boolean(campaign && round.level === FINAL_ROUND);
  const forecast = campaign ? nextEncounter(campaign, round.level) : undefined;
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (!mounted) {
      setRound(newRound(1, STARTING_MONEY));
      setMounted(true);
    }
  }, [mounted]);
  const [owned, setOwned] = useState<AbilityId[]>([]);
  const [shop, setShop] = useState<AbilityId[]>([]);
  const [selectedShopChip, setSelectedShopChip] = useState<AbilityId | null>(null);
  const [log, setLog] = useState<{ id: number; text: string; kind: "good" | "bad" | "info" }[]>([
    { id: 0, text: "Pull the lever · Minimum wager $100", kind: "info" },
  ]);
  const [lastJackpot, setLastJackpot] = useState<number | null>(null);
  useEffect(() => {
    if (lastJackpot === null) return;
    const timer = setTimeout(() => setLastJackpot(null), 1500);
    return () => clearTimeout(timer);
  }, [lastJackpot]);
  const [shake, setShake] = useState(0);
  const [coinPop, setCoinPop] = useState(0);
  const [leverPull, setLeverPull] = useState(0);
  const [floater, setFloater] = useState<{ id: number; amount: number; kind: "good" | "bad" } | null>(null);
  const [reelStatus, setReelStatus] = useState<("spinning" | "stopping" | "stopped")[]>(["stopped", "stopped", "stopped"]);
  const [flavor, setFlavor] = useState<{ id: number; text: string; tier: "sick" | "good" | "ok" | "bad" | "miss" } | null>(null);

  // run-scoped modifiers
  const [jackpotBoost, setJackpotBoost] = useState(0);
  const [protectedRounds, setProtectedRounds] = useState(0);
  const [revived, setRevived] = useState(false);
  const [pickedDigit, setPickedDigit] = useState<number | null>(null);
  const [savedSlot, setSavedSlot] = useState<{ index: number; value: number } | null>(null);
  const [indiePicking, setIndiePicking] = useState(false);
  const [extraLives, setExtraLives] = useState(0);

  // combo UI
  const [showBook, setShowBook] = useState(false);
  const [comboFlyers, setComboFlyers] = useState<ComboFlyer[]>([]);
  const [comboFlashes, setComboFlashes] = useState<ComboFlash[]>([]);
  const chipRefs = useRef<Map<AbilityId, HTMLDivElement | null>>(new Map());

  // ---- Surge state (reset every round) ----
  const [usedSurges, setUsedSurges] = useState<AbilityId[]>([]);
  // Hallucination is a 2-use, single-spin surge (not a once-per-round flag)
  const [hallucinationUses, setHallucinationUses] = useState(0);
  // Disciplined combo lets the player retry Basics once
  const [mathAttemptsLeft, setMathAttemptsLeft] = useState(1);
  // Persisted across runs: which abilities have ever been bought (for Book of Chems)
  const [discoveredAbilities, setDiscoveredAbilities] = useState<AbilityId[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("jl_discovered_abilities");
      const value: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(value) ? ABILITIES.filter(chip => value.includes(chip.id)).map(chip => chip.id) : [];
    } catch { return []; }
  });
  const [bookTab, setBookTab] = useState<"combos" | "abilities">("combos");
  const [bitingMode, setBitingMode] = useState(false);
  const [biteFxReel, setBiteFxReel] = useState<{ id: number; index: number } | null>(null);
  const [mathBoostActive, setMathBoostActive] = useState(false);
  const [hallucinationActive, setHallucinationActive] = useState(false);
  const [mathChallenge, setMathChallenge] = useState<MathProblem | null>(null);
  const [mathInput, setMathInput] = useState("");
  const [mathFeedback, setMathFeedback] = useState<string | null>(null);

  // Snapshot of last settled spin so Bite can re-settle a reroll
  const [lastSpinPreMoney, setLastSpinPreMoney] = useState<number | null>(null);
  const [lastSpinFinal, setLastSpinFinal] = useState<number[] | null>(null);
  const [lastSpinWager, setLastSpinWager] = useState<number | null>(null);

  // Boss state (round-scoped)
  const [activeBosses, setActiveBosses] = useState<BossId[]>([]);
  const [disabledAbility, setDisabledAbility] = useState<AbilityId | null>(null);
  const [dgPenalty, setDgPenalty] = useState(0);     // Devil's Gambit jackpot penalty %
  const [spinsThisRound, setSpinsThisRound] = useState(0);
  const [showBossBanner, setShowBossBanner] = useState(false);

  // Mythical state
  const [addedSlots, setAddedSlots] = useState(0);              // Winner Stays On
  const [pgSlot, setPgSlot] = useState<number | null>(null);    // Playing God slot index
  const [pgDigit, setPgDigit] = useState<number | null>(null);  // Playing God digit
  const [disabledSlot, setDisabledSlot] = useState<number | null>(null); // Overwrite: disabled for next spin
  const [showOverwrite, setShowOverwrite] = useState(false);
  const [quantumArmed, setQuantumArmed] = useState(false);
  const [quantumSims, setQuantumSims] = useState<number[][] | null>(null);
  // Inking Mistake state
  const [showInkingDyes, setShowInkingDyes] = useState(false);
  const [tempAbilities, setTempAbilities] = useState<AbilityId[]>([]);
  const [inkingTrigger, setInkingTrigger] = useState(0);
  const [inkingTrack, setInkingTrack] = useState<"inking" | "nitro">("inking");
  // Finale cooldown — usable when round.level >= finaleAvailableLevel
  const [finaleAvailableLevel, setFinaleAvailableLevel] = useState(1);
  // Underverse combo: nullify negatives for the next N reels
  const [underverseReels, setUnderverseReels] = useState(0);
  const reelCount = 3 + addedSlots;
  const [underverseTriggered, setUnderverseTriggered] = useState(false);

  // Refraction: per-spin random buff
  type RefractionBuff = "luck" | "mult" | "credit" | "cashback" | "wagerback";
  const REFRACTION_BUFFS: RefractionBuff[] = ["luck", "mult", "credit", "cashback", "wagerback"];
  const REFRACTION_LABEL: Record<RefractionBuff, string> = {
    luck: "+15% Jackpot Luck",
    mult: "+50% Payout",
    credit: "+2 Credits on Win",
    cashback: "Losses ÷ 2",
    wagerback: "Wager Refund on Loss",
  };
  const [refractionLast, setRefractionLast] = useState<RefractionBuff | null>(null);

  // Reset: snapshot of state taken before each undoable action
  interface ResetSnapshot {
    money: number; credits: number; wager: number; reels: number[];
    round: RoundState; usedSurges: AbilityId[];
    hallucinationUses: number; hallucinationActive: boolean; mathBoostActive: boolean;
    dgPenalty: number; spinsThisRound: number;
    addedSlots: number; disabledSlot: number | null; quantumArmed: boolean;
    pickedDigit: number | null; jackpotBoost: number; protectedRounds: number; extraLives: number;
    tempAbilities: AbilityId[]; refractionLast: RefractionBuff | null;
    lastSpinPreMoney: number | null; lastSpinFinal: number[] | null; lastSpinWager: number | null;
    arcade: ReturnType<typeof freshArcadeChips>;
    finaleAvailableLevel: number; revived: boolean; savedSlot: typeof savedSlot;
    indiePicking: boolean; underverseReels: number; underverseTriggered: boolean;
    mathAttemptsLeft: number; campaignStyle: CampaignStyle;
    label: string;
  }
  const [resetSnapshot, setResetSnapshot] = useState<ResetSnapshot | null>(null);


  // Underverse combo: when both Inking Mistake AND Overwrite have been used this round, arm 3 reels of negativity-null.
  useEffect(() => {
    if (underverseTriggered) return;
    if (!usedSurges.includes("overwrite") || !usedSurges.includes("inkingmistake")) return;
    if (encounter?.trial === "no_mythical" || disabledAbility === "overwrite" || disabledAbility === "inkingmistake") return;
    if (encounter?.trial === "loadout" && (!loadout.includes("overwrite") || !loadout.includes("inkingmistake"))) return;
    const ownedBoth = (owned.includes("overwrite") || tempAbilities.includes("overwrite"))
      && (owned.includes("inkingmistake") || tempAbilities.includes("inkingmistake"));
    if (!ownedBoth) return;
    setUnderverseTriggered(true);
    setUnderverseReels(3);
    triggerCombo(COMBOS.find(c => c.id === "underverse")!);
  // triggerCombo is stable enough; we only care about surge/owned changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usedSurges, owned, tempAbilities, underverseTriggered, disabledAbility, encounter, loadout]);

  // ---------- Debug menu (ArrowUp x10 to enable, ArrowDown x10 to disable) ----------
  const [debugOpen, setDebugOpen] = useState(false);
  const [debugMoney, setDebugMoney] = useState("");
  const [debugCredits, setDebugCredits] = useState("");
  const [debugLevel, setDebugLevel] = useState("");
  const [debugChip, setDebugChip] = useState<AbilityId | "">("");
  const upSeqRef = useRef(0);
  const downSeqRef = useRef(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowUp") {
        upSeqRef.current += 1; downSeqRef.current = 0;
        if (upSeqRef.current >= 10) { setDebugOpen(true); upSeqRef.current = 0; }
      } else if (e.key === "ArrowDown") {
        downSeqRef.current += 1; upSeqRef.current = 0;
        if (downSeqRef.current >= 10) { setDebugOpen(false); downSeqRef.current = 0; }
      } else { upSeqRef.current = 0; downSeqRef.current = 0; }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const applyDebug = () => {
    if (debugMoney !== "") {
      const v = Math.max(0, Math.floor(Number(debugMoney) || 0));
      setMoney(v);
      setRound(r => ({ ...r, roundStartMoney: v }));
    }
    if (debugCredits !== "") {
      setCredits(Math.max(0, Math.floor(Number(debugCredits) || 0)));
    }
    if (debugLevel !== "") {
      const lvl = Math.max(1, Math.floor(Number(debugLevel) || 1));
      const baseMoney = debugMoney !== "" ? Math.max(0, Math.floor(Number(debugMoney) || 0)) : money;
      if (campaign) beginRound(lvl, baseMoney);
      else setRound(newRound(lvl, baseMoney));
    }
    setDebugMoney(""); setDebugCredits(""); setDebugLevel("");
  };

  // Keep reels array sized to reelCount
  useEffect(() => {
    setReels(r => {
      if (r.length === reelCount) return r;
      if (r.length < reelCount) return [...r, ...Array(reelCount - r.length).fill(0)];
      return r.slice(0, reelCount);
    });
    setReelStatus(s => {
      if (s.length === reelCount) return s;
      if (s.length < reelCount) return [...s, ...Array(reelCount - s.length).fill("stopped") as ("spinning"|"stopping"|"stopped")[]];
      return s.slice(0, reelCount);
    });
  }, [reelCount]);


  const restriction = (id: AbilityId) => {
    if (disabledAbility === id) return "DEFUNCT";
    if (encounter?.trial === "no_mythical" && CHIP_BY_ID[id].rarity === "mythical") return "BENCHED";
    if (encounter?.trial === "loadout" && !loadout.includes(id)) return "BENCHED";
    return null;
  };
  const has = (id: AbilityId) =>
    (owned.includes(id) || tempAbilities.includes(id)) && !restriction(id);
  const picksRequired = Math.min(3, owned.length);
  const readyForBoss = (encounter?.trial !== "sacrifice" || sacrificeChoices.length === 0 || disabledAbility !== null)
    && (encounter?.trial !== "loadout" || loadout.length === picksRequired);
  const hasCombo = (c: Combo) => has(c.parts[0]) && has(c.parts[1]);
  const surgeUsed = (id: AbilityId) => {
    if (id === "hallucination") return hallucinationUses >= 2 || hallucinationActive;
    if (id === "quantum") return quantumArmed || usedSurges.includes(id);
    if (id === "lap") return arcade.lapUsed;
    if (isLongSurge(id)) {
      const armed = id === "wild" ? arcade.wildReel !== null : id === "orbital" ? arcade.orbitalDigit !== null : arcade.encore;
      return armed || round.level < arcade.readyAt[id];
    }
    if (id === "finale") return round.level < finaleAvailableLevel;
    return usedSurges.includes(id);
  };
  const bossActive = (id: BossId) => activeBosses.includes(id);
  const bossRound = Boolean(encounter || activeBosses.length);
  const baseMinWager = bossActive("deathly_addiction") ? 300 : MIN_WAGER;
  const effMinWager = hallucinationActive ? Math.min(HALLUCINATION_MIN_WAGER, baseMinWager) : baseMinWager;
  const refreshCost = has("honk") && !arcade.honkUsed && shopEntryCredits !== null && shopEntryCredits <= 3 ? 1 : 2;
  const wagerStep = hallucinationActive ? 10 : 100;
  const clampWager = (value: number) => Math.max(effMinWager, Math.min(Math.floor(money), Math.floor(value)));
  const activeCombos = COMBOS.filter(hasCombo);
  const canSpin = phase === "play" && !spinning && wager >= effMinWager && wager <= money
    && !bitingMode && !indiePicking && !quantumSims
    && (arcade.overtime || !bossActive("last_reel") || spinsThisRound < 10);

  function chipStatus(id: AbilityId) {
    const locked = restriction(id);
    if (locked) return locked;
    if (id === "lap") return arcade.lapUsed ? "USED THIS RUN" : finaleFight ? "RESTING" : "AT GOAL";
    if (id === "inkingmistake" && encounter?.trial === "loadout") return "HAND LOCKED";
    if (id === "strawberry") return arcade.berries === 3 ? "COLLECTED" : `${arcade.berries} / 3 BERRIES`;
    if (id === "bones") return `${arcade.bones} / 5 BONES`;
    if (id === "nohit" && arcade.winPair) return "NEXT WIN +30%";
    if (id === "style") {
      if (arcade.stylePaid) return "S-RANK PAID";
      if (arcade.styleBands === 7) return "NEXT WIN 2×";
      return ["LOW", "MID", "HIGH"].map((name, index) => arcade.styleBands & (1 << index) ? `✓ ${name}` : name).join(" · ");
    }
    if (id === "rhythm" && arcade.rhythm) return "NEXT WIN +25%";
    if (id === "quantum" && quantumArmed) return "ARMED";
    if (isLongSurge(id)) {
      if ((id === "wild" && arcade.wildReel !== null) || (id === "orbital" && arcade.orbitalDigit !== null) || (id === "encore" && arcade.encore)) return "ARMED";
      if (round.level < arcade.readyAt[id]) return `READY R${arcade.readyAt[id]}`;
    }
    if (id === "finale" && surgeUsed(id)) return `READY R${finaleAvailableLevel}`;
    if (id === "hallucination" && surgeUsed(id) && hallucinationActive) return "ARMED";
    return surgeUsed(id) ? "USED" : CHIP_BY_ID[id].kind === "surge" ? "SURGE" : "PASSIVE";
  }

  const baseJackpotChance = campaign ? CAMPAIGN_JACKPOT_RATE : round.level === 1 ? 0.2 : 0.1;
  const baseLossRate = has("winitall") ? 5 : campaign ? CAMPAIGN_LOSS_RATE : 1.5;

  const progressBonus = useMemo(() => {
    const start = round.roundStartMoney;
    const goalDelta = Math.max(1, round.goal - start);
    const pct = Math.max(0, Math.min(1, (money - start) / goalDelta));
    return 0.08 * (1 - pct);
  }, [money, round]);

  const riskBonus = useMemo(() => {
    if (money <= 0) return 0;
    const share = Math.min(1, wager / money);
    return 0.05 * share;
  }, [wager, money]);

  const effJackpotChance = Math.max(
    0.01,
    Math.min(
      0.85,
      baseJackpotChance + (has("ringer") ? jackpotBoost / 100 : 0) + progressBonus + riskBonus - dgPenalty / 100,
    ),
  );


  function pushLog(text: string, kind: "good" | "bad" | "info" = "info") {
    setLog((l) => [{ id: Date.now() + Math.random(), text, kind }, ...l].slice(0, 8));
  }

  function rollShop() {
    const available = ABILITIES.filter(chip => !owned.includes(chip.id));
    const regular = shuffle(available.filter(chip => chip.rarity !== "mythical"));
    const guaranteedSurge = regular.find(chip => chip.kind === "surge");
    const offers = guaranteedSurge ? [guaranteedSurge] : [];
    offers.push(...regular.filter(chip => chip !== guaranteedSurge).slice(0, 5 - offers.length));
    const mythicals = shuffle(available.filter(chip => chip.rarity === "mythical"));
    if (mythicals.length && (!offers.length || Math.random() < 0.18)) {
      if (offers.length < 5) offers.push(mythicals[0]);
      else offers[rng(guaranteedSurge ? 1 : 0, offers.length - 1)] = mythicals[0];
    }
    setShop(shuffle(offers.map(chip => chip.id)));
  }

  function refreshShop() {
    if (phase !== "shop" || credits < refreshCost || bossActive("chip_shop")) return;
    setCredits(c => c - refreshCost);
    if (refreshCost === 1) {
      setArcade(a => ({ ...a, honkUsed: true }));
      pushLog("HONK! Refresh cost 1 credit", "good");
    }
    setSelectedShopChip(null);
    rollShop();
  }

  function addOwnedChip(id: AbilityId) {
    setOwned(current => current.includes(id) ? current : [...current, id]);
    setShop(current => current.filter(chip => chip !== id));
    setSelectedShopChip(current => current === id ? null : current);
  }

  function grantDebugChip(id: AbilityId) {
    if (!debugOpen || phase !== "play" || spinLock.current || quantumSims || owned.includes(id)) return;
    addOwnedChip(id);
    setDebugChip("");
    pushLog(`DEBUG GRANT · ${CHIP_BY_ID[id].name}`, "info");
  }

  function grantRandomDebugChip() {
    const available = ABILITIES.filter(chip => !owned.includes(chip.id));
    if (available.length) grantDebugChip(flavorPick(available).id);
  }

  function buyAbility(id: AbilityId) {
    if (bossActive("chip_shop")) { pushLog("CHIP SHOP boss: cannot buy chips this round", "bad"); return; }
    const ab = CHIP_BY_ID[id];
    const cost = ab.cost ?? 3;
    if (credits < cost) { pushLog(`Need ${cost} credits to buy a chip`, "bad"); return; }
    if (phase !== "shop" || !shop.includes(id) || owned.includes(id)) return;
    setCredits(c => c - cost);
    addOwnedChip(id);
    setDiscoveredAbilities(current => {
      if (current.includes(id)) return current;
      const next = [...current, id];
      try { window.localStorage.setItem("jl_discovered_abilities", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
    pushLog(`Bought ${ab.name}!`, "good");
  }

  function rollBossesFor(level: number): BossId[] {
    if (level < 5 || level % 5 !== 0) return [];
    const count = level >= 20 ? 2 : 1;
    const pool = [...BOSSES.map(b => b.id)];
    // Shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }

  function nextRound() {
    beginRound(round.level + 1, money);
  }

  function beginRound(nextLevel: number, balance: number) {
    const event = getEncounter(campaign, nextLevel);
    const bosses = campaign ? [...(event?.houseRules ?? [])] : rollBossesFor(nextLevel);
    let nr = newRound(nextLevel, balance, campaign);
    if (bosses.includes("greedy_house")) {
      nr = { ...nr, goal: Math.floor(nr.goal * 1.25) };
    }
    setRound(nr);
    setDeadlineLoss(false);
    setCampaignStyle(INITIAL_STYLE);
    setSacrificeChoices(event?.trial === "sacrifice" ? shuffle(owned).slice(0, 2) : []);
    setLoadout(event?.trial === "loadout" && owned.length <= 3 ? owned : []);
    if (event?.trial === "no_mythical") setAddedSlots(0);
    setSelectedShopChip(null);
    setShopEntryCredits(null);
    setResetSnapshot(null);
    setSavedSlot(null);
    setIndiePicking(false);
    setArcade(a => ({
      ...freshArcadeChips(),
      bones: a.bones,
      readyAt: a.readyAt,
      lapUsed: a.lapUsed,
    }));
    setActiveBosses(bosses);
    setSpinsThisRound(0);
    setDgPenalty(0);
    // Defunct: pick a random owned ability to disable for the round
    if (bosses.includes("defunct") && owned.length > 0) {
      const pick = owned[Math.floor(Math.random() * owned.length)];
      setDisabledAbility(pick);
    } else {
      setDisabledAbility(null);
    }
    setPickedDigit(null);
    if (protectedRounds > 0) setProtectedRounds(p => Math.max(0, p - 1));
    // Refresh surge slots and clear per-round surge effects.
    setUsedSurges([]);
    setBitingMode(false);
    setMathBoostActive(false);
    setHallucinationActive(false);
    setHallucinationUses(0);
    setMathAttemptsLeft(1);
    setMathChallenge(null);
    setMathInput("");
    setMathFeedback(null);
    setLastSpinPreMoney(null);
    setLastSpinFinal(null);
    setLastSpinWager(null);
    setDisabledSlot(null);
    setQuantumArmed(false);
    setQuantumSims(null);
    // Inking Mistake / Underverse round resets
    setTempAbilities([]);
    setShowInkingDyes(false);
    setUnderverseReels(0);
    setUnderverseTriggered(false);
    setPhase("play");

    setShowBossBanner(Boolean(event || bosses.length));
    if (event || bosses.length) {
      pushLog(`★ BOSS ROUND ${nextLevel} · ${event?.name ?? bosses.map(b => bossById(b).name).join(" + ")}`, "bad");
    } else {
      pushLog(`Round ${nextLevel} begins. Goal: ${fmt(nr.goal)}+`, "info");
    }
  }


  // ----- Trigger a combo: chips fly to center, sprays play, then success + flavor -----
  function triggerCombo(combo: Combo) {
    // Ambient vignette tint + big intensity swell for combos.
    const comboColors: Record<ComboId, string> = {
      invdet:       "80,220,255",   // cyan
      creative:     "255,110,200",  // pink
      deadringer:   "255,215,80",   // gold
      upthegame:    "255,140,60",   // orange
      disciplined:  "90,230,120",   // green
      probablyhigh: "200,120,255",  // lavender
      underverse:   "140,60,220",   // deep purple
    };
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const STAMP_MS = 580;
    const STAMP_GAP_MS = 125;
    const LANDING_MS = 245;

    const flyers: ComboFlyer[] = combo.parts.map((aid, idx) => {
      const a = ABILITIES.find(x => x.id === aid)!;
      const el = chipRefs.current.get(aid);
      let dx = 0, dy = 0;
      if (el) {
        const r = el.getBoundingClientRect();
        dx = r.left + r.width / 2 - cx;
        dy = r.top + r.height / 2 - cy;
      } else {
        dx = (idx === 0 ? -200 : 200);
        dy = 250;
      }
      return {
        key: Date.now() + idx + Math.random(),
        abilityId: aid,
        color: a.color,
        dx,
        dy,
        delay: idx * STAMP_GAP_MS,
      };
    });
    setComboFlyers((prev) => [...prev, ...flyers]);

    // Per chip: spray on takeoff, screen flash on landing
    flyers.forEach((f, i) => {
      setTimeout(() => sfx.spray(i), f.delay);
      const flash: ComboFlash = { key: f.key + 1, color: f.color, delay: f.delay + LANDING_MS };
      setTimeout(() => {
        setComboFlashes((prev) => [...prev, flash]);
        setTimeout(() => {
          setComboFlashes((prev) => prev.filter(x => x.key !== flash.key));
        }, 500);
      }, flash.delay);
    });

    // After every chip has fully played, show flavor + success
    const finaleAt = STAMP_MS + (flyers.length - 1) * STAMP_GAP_MS;
    setTimeout(() => {
      sfx.success();
      setFlavor({ id: Date.now() + Math.random(), text: combo.flavor, tier: "sick" });
    }, finaleAt);

    setTimeout(() => {
      setComboFlyers((prev) => prev.filter((f) => !flyers.some((x) => x.key === f.key)));
    }, finaleAt + 600);

    pushLog(`COMBO: ${combo.name} — ${combo.flavor}`, "good");
  }

  // ----- Spin generation helpers -----
  function genFinal(extraLuck = 0, useSavedReel = true): number[] {
    const effLuck = Math.max(0.01, Math.min(0.95, effJackpotChance + extraLuck));
    const isJackpot = Math.random() < effLuck;
    const isSpecial670 = !isJackpot && reelCount === 3 && Math.random() < 0.06;
    const luckyDigit = has("minceraft") ? pickedDigit : null;
    let final: number[];
    if (isJackpot) {
      const n = luckyDigit !== null && Math.random() < 0.15 ? luckyDigit : rng(0, 9);
      final = Array(reelCount).fill(n);
    } else if (isSpecial670) {
      final = [6, 7, 0];
    } else {
      final = Array.from({ length: reelCount }, () => rollWeightedDigit(luckyDigit, 15));
      if (final.every(v => v === final[0])) {
        const index = rng(0, reelCount - 1);
        final[index] = (final[index] + rng(1, 9)) % 10;
      }
    }
    if (useSavedReel && has("indiecross") && savedSlot && savedSlot.index < reelCount) final[savedSlot.index] = savedSlot.value;
    return final;
  }

  // ---- Reset snapshot helpers ----
  function captureSnapshot(label: string) {
    setResetSnapshot({
      money, credits, wager, reels: [...reels], round,
      usedSurges: [...usedSurges],
      hallucinationUses, hallucinationActive, mathBoostActive,
      dgPenalty, spinsThisRound,
      addedSlots, disabledSlot, quantumArmed,
      pickedDigit, jackpotBoost, protectedRounds, extraLives,
      tempAbilities: [...tempAbilities],
      refractionLast,
      lastSpinPreMoney, lastSpinFinal: lastSpinFinal ? [...lastSpinFinal] : null, lastSpinWager,
      arcade, finaleAvailableLevel, revived, savedSlot, indiePicking,
      underverseReels, underverseTriggered, mathAttemptsLeft, campaignStyle,
      label,
    });
  }
  function applyReset() {
    const s = resetSnapshot;
    if (!s) { pushLog("Nothing to Reset", "bad"); return; }
    setMoney(s.money); setCredits(s.credits); setWager(s.wager); setReels(s.reels); setRound(s.round);
    // Restore usedSurges (the ability that was used is refreshed), then mark reset itself used.
    setUsedSurges([...s.usedSurges, "reset"]);
    setHallucinationUses(s.hallucinationUses); setHallucinationActive(s.hallucinationActive);
    setMathBoostActive(s.mathBoostActive);
    setDgPenalty(s.dgPenalty); setSpinsThisRound(s.spinsThisRound);
    setAddedSlots(s.addedSlots); setDisabledSlot(s.disabledSlot); setQuantumArmed(s.quantumArmed);
    setPickedDigit(s.pickedDigit); setJackpotBoost(s.jackpotBoost);
    setProtectedRounds(s.protectedRounds); setExtraLives(s.extraLives);
    setTempAbilities(s.tempAbilities); setRefractionLast(s.refractionLast);
    setLastSpinPreMoney(s.lastSpinPreMoney); setLastSpinFinal(s.lastSpinFinal); setLastSpinWager(s.lastSpinWager);
    setArcade(s.arcade);
    setFinaleAvailableLevel(s.finaleAvailableLevel);
    setRevived(s.revived);
    setSavedSlot(s.savedSlot);
    setIndiePicking(s.indiePicking);
    setUnderverseReels(s.underverseReels);
    setUnderverseTriggered(s.underverseTriggered);
    setMathAttemptsLeft(s.mathAttemptsLeft);
    setCampaignStyle(s.campaignStyle);
    setFloater(null); setLastJackpot(null);
    pushLog(`RESET! Undid "${s.label}"`, "good");
    setFlavor({ id: Date.now(), text: "Maybe it's time", tier: "sick" });
    setResetSnapshot(null);
    sfx.success();
  }


  function resolveTargets(final: number[]) {
    return targetOutcome(final, disabledSlot, has("wild") ? arcade.wildReel : null, has("orbital") ? arcade.orbitalDigit : null);
  }

  function outcome(final: number[], excluded = disabledSlot) {
    const active = final.filter((_, index) => index !== excluded);
    const special = final.length === 3 && excluded === null ? specialCombo(final) : null;
    const matched = active.length >= 2 && active.every(digit => digit === active[0]);
    return { active, special, matched };
  }

  function isPositiveOutcome(final: number[]): boolean {
    const result = resolveTargets(final);
    if (result.strike === "backfire") return false;
    const { special, matched } = outcome(result.digits);
    return Boolean(special) || matched;
  }

  function basicPayout(final: number[], excluded: number | null) {
    const { active, special, matched } = outcome(final, excluded);
    if (!matched && !special) return 0;
    const digit = special ? Number(special.label[0]) : active[0];
    const surplus = special ? special.mult - 1 : digit / 100;
    const multiplier = 1 + surplus * (1 + addedSlots) * (has("winitall") ? 3 : 1);
    const creative = hasCombo(COMBOS.find(c => c.id === "creative")!) && pickedDigit === digit;
    return wager * multiplier * (creative ? 2 : 1) * (mathBoostActive ? 3 : 1);
  }

  function chooseRefraction() {
    if (!has("refraction")) {
      setRefractionLast(null);
      return null;
    }
    const buff = flavorPick(REFRACTION_BUFFS);
    setRefractionLast(buff);
    pushLog(`REFRACTION · ${REFRACTION_LABEL[buff]}`, "good");
    return buff;
  }

  function spin() {
    if (phase !== "play" || spinLock.current || quantumSims) return;
    if (wager < effMinWager || wager > money) return;
    if (indiePicking || bitingMode) return;
    if (!arcade.overtime && bossActive("last_reel") && spinsThisRound >= 10) return;
    if (quantumArmed) {
      const buff = chooseRefraction();
      const luck = buff === "luck" ? 0.15 : 0;
      setQuantumSims(Array.from({ length: 3 }, () => genFinal(luck)));
      return;
    }
    captureSnapshot("Spin");
    const buff = chooseRefraction();
    playSpin(genFinal(buff === "luck" ? 0.15 : 0), buff);
  }

  function playSpin(final: number[], buff: RefractionBuff | null, quantumMult = 1) {
    spinLock.current = true;
    setSpinning(true);
    setSpinsThisRound(count => count + 1);
    setLastJackpot(null);
    setStrikeFlash(0);
    if (savedSlot) setSavedSlot(null);
    const target = resolveTargets(final);
    const bonus = arcade.encore && has("encore") && isPositiveOutcome(final) ? genFinal(0, false) : null;
    const finish = () => {
      if (bonus && has("indiecross")) setReels(target.digits);
      settleSpin(target.digits, { refraction: buff, quantumMult, target, encoreFinal: bonus });
      setSpinning(false);
      spinLock.current = false;
    };
    const afterTarget = () => {
      if (bonus) {
        pushLog("ENCORE! Free spin rolling", "good");
        setFlavor({ id: Date.now(), text: "ENCORE!", tier: "good" });
        runReelAnimation(bonus, finish);
      } else {
        finish();
      }
    };
    runReelAnimation(final, () => {
      if (target.strike === "hit") {
        setStrikeFlash(Date.now());
        setReels(target.digits);
        sfx.success();
      } else if (target.factor < 1) {
        setReels(target.digits);
        setFlavor({ id: Date.now(), text: "REEL IS WILD", tier: "good" });
      }
      if (target.strike === "hit" || (bonus && target.factor < 1)) {
        transitionTimer.current = setTimeout(afterTarget, 460);
      } else {
        afterTarget();
      }
    });
  }

  function runReelAnimation(final: number[], onDone: () => void) {
    setLeverPull(n => n + 1);
    setReelStatus(Array(reelCount).fill("spinning") as ("spinning"|"stopping"|"stopped")[]);

    let ticks = 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const maxTicks = reducedMotion ? reelCount : 12 + reelCount * 4;
    const reelStop = Array.from({ length: reelCount }, (_, i) => maxTicks - (reelCount - 1 - i) * (reducedMotion ? 1 : 5));
    const stopFired = Array(reelCount).fill(false);
    spinTimer.current = setInterval(() => {
      ticks++;
      setReels((cur) => cur.map((c, i) => (i >= reelCount ? c : (ticks >= reelStop[i] ? final[i] : rng(0, 9)))));
      setReelStatus((cur) =>
        cur.map((s, i) => {
          if (i >= reelCount) return s;
          if (ticks >= reelStop[i]) return "stopped";
          if (ticks >= reelStop[i] - 3) return "stopping";
          return "spinning";
        }) as ("spinning" | "stopping" | "stopped")[]
      );
      for (let i = 0; i < reelCount; i++) {
        if (!stopFired[i] && ticks >= reelStop[i]) {
          stopFired[i] = true;
          if (i > 0) {
            const slice = final.slice(0, i + 1);
            if (slice.every(v => v === slice[0])) sfx.spray(Math.min(i - 1, 3));
          }
        }
      }
      if (ticks >= maxTicks) {
        if (spinTimer.current !== null) clearInterval(spinTimer.current);
        spinTimer.current = null;
        setReels(final);
        setReelStatus(Array(reelCount).fill("stopped") as ("spinning"|"stopping"|"stopped")[]);
        onDone();
      }
    }, reducedMotion ? 35 : 55);
  }


  function settleSpin(final: number[], opts?: {
    overrideMoney?: number; originalWager?: number; skipStacks?: boolean; isBite?: boolean;
    quantumMult?: number; refraction?: RefractionBuff | null;
    target?: ReturnType<typeof targetOutcome>; encoreFinal?: number[] | null;
  }) {
    const stake = opts?.originalWager ?? wager;
    const baseMoney = opts?.overrideMoney ?? money;
    const backfire = opts?.target?.strike === "backfire";
    const skipStacks = !!opts?.skipStacks;
    const qMult = opts?.quantumMult ?? 1;
    const refr = opts?.refraction ?? null;
    let newMoney = baseMoney - stake;
    let delta = 0;


    // Active reels (excluding the slot disabled by Overwrite for this spin)
    const activeIdx = final.map((_, i) => i).filter(i => i !== disabledSlot);
    const activeVals = activeIdx.map(i => final[i]);
    const special = !backfire && final.length === 3 && disabledSlot === null ? specialCombo(final) : null;
    const threeOfAKind = !backfire && !special && activeVals.length >= 2 && activeVals.every(v => v === activeVals[0]);
    const nearMiss = !backfire && !threeOfAKind && !special && activeVals.length >= 2 && (() => {
      const counts: Record<number, number> = {};
      for (const v of activeVals) counts[v] = (counts[v] ?? 0) + 1;
      return Object.values(counts).some(c => c >= 2);
    })();

    // Winner Stays On boost: each added slot grants +100% on the bonus part of the jackpot multiplier.
    const wsoBoost = 1 + addedSlots;


    const comboInvDet     = COMBOS.find(c => c.id === "invdet")!;
    const comboCreative   = COMBOS.find(c => c.id === "creative")!;
    const comboDeadRinger = COMBOS.find(c => c.id === "deadringer")!;
    const comboUpTheGame  = COMBOS.find(c => c.id === "upthegame")!;

    if (special) {
      let mult = 1 + (special.mult - 1) * wsoBoost;
      if (has("winitall")) mult = 1 + (mult - 1) * 3;
      mult *= qMult;

      newMoney = baseMoney + stake * mult;
      // Creative Mode: if the special's first digit equals picked digit
      if (hasCombo(comboCreative) && pickedDigit !== null && parseInt(special.label[0], 10) === pickedDigit) {
        newMoney = baseMoney + stake * mult * 2;
        triggerCombo(comboCreative);
      }
      // Basics In Behavior: triple earnings if math boost is active
      if (mathBoostActive) {
        newMoney = baseMoney + (newMoney - baseMoney) * 3;
      }
      delta = newMoney - baseMoney;
      if (!skipStacks) {
        if (has("ringer")) setJackpotBoost(b => Math.min(50, b + 5));
        if (has("idle")) setProtectedRounds(2);
        if (hasCombo(comboDeadRinger)) {
          setExtraLives(x => Math.min(3, x + 1));
          triggerCombo(comboDeadRinger);
        }
      }
      setLastJackpot(parseInt(special.label[0], 10));
      setCoinPop(n => n + 1);
      sfx.success();
      window.dispatchEvent(new CustomEvent("jl:pulse", { detail: { intensity: 1.0, color: "255,215,0" } }));

      setFloater({ id: Date.now(), amount: delta, kind: "good" });
      setFlavor({ id: Date.now(), text: special.flavor, tier: special.tier });
      pushLog(`${special.label}! ${special.flavor} +${fmt(stake * mult)}`, "good");

    } else if (threeOfAKind) {
      const j = activeVals[0];
      let mult = 1 + (j / 100) * wsoBoost;
      if (has("winitall")) mult = 1 + (j / 100) * 3 * wsoBoost;
      mult *= qMult;
      newMoney = baseMoney + stake * mult;
      // Creative Mode: jackpot on picked digit → 2× earnings
      if (hasCombo(comboCreative) && pickedDigit !== null && j === pickedDigit) {
        newMoney = baseMoney + stake * mult * 2;
        triggerCombo(comboCreative);
      }
      if (mathBoostActive) {
        newMoney = baseMoney + (newMoney - baseMoney) * 3;
      }
      delta = newMoney - baseMoney;
      if (!skipStacks) {
        if (has("ringer")) setJackpotBoost(b => Math.min(50, b + 5));
        if (has("idle")) setProtectedRounds(2);
        if (hasCombo(comboDeadRinger)) {
          setExtraLives(x => Math.min(3, x + 1));
          triggerCombo(comboDeadRinger);
        }
      }
      setLastJackpot(j);
      setCoinPop(n => n + 1);
      sfx.success();
      window.dispatchEvent(new CustomEvent("jl:pulse", { detail: { intensity: Math.min(1, 0.5 + j / 20), color: j >= 7 ? "255,215,0" : "80,220,255" } }));

      setFloater({ id: Date.now(), amount: delta, kind: "good" });
      const tier = j >= 7 ? "sick" : j >= 4 ? "good" : "ok";
      setFlavor({ id: Date.now(), text: flavorPick(FLAVOR[tier]), tier });
      pushLog(`JACKPOT ${activeVals.map(()=>j).join("")}! +${fmt(stake * mult)}`, "good");


    } else {
      let totalLoss = stake * baseLossRate;
      if (nearMiss && has("ihatethis")) {
        totalLoss = 0;
        pushLog("I HATE THIS GAME! Near miss negated", "good");
        setFlavor({ id: Date.now(), text: "W)IDAOIDPJAPWODIJ", tier: "good" });
      } else {
        if (has("invincible") && Math.random() < 0.01) {
          totalLoss = 0;
          pushLog("INVINCIBLE! No loss", "good");
        }
        if (has("idle") && protectedRounds > 0) totalLoss *= 0.5;
        if (has("ante")) totalLoss -= totalLoss * 0.05;
        // Up the GAME: 15% chance to cut loss by 90%
        if (totalLoss > 0 && hasCombo(comboUpTheGame) && Math.random() < 0.15) {
          totalLoss *= 0.1;
          triggerCombo(comboUpTheGame);
        }
        // Basics In Behavior: divide losses by 3 if math boost active
        if (mathBoostActive) totalLoss /= 3;
        // Probably High combo: +5% protection when Hallucination is active
        if (totalLoss > 0 && hallucinationActive && hasCombo(COMBOS.find(c => c.id === "probablyhigh")!)) {
          totalLoss *= 0.95;
          pushLog("PROBABLY HIGH! +5% protection", "good");
        }
      }

      // High Roller boss: losses +25%
      if (totalLoss > 0 && bossActive("high_roller")) totalLoss *= 1.25;
      // Devil's Gambit: every non-jackpot adds +5% jackpot-chance penalty (round only)
      if (bossActive("devils_gambit") && !skipStacks) {
        setDgPenalty(p => p + 5);
        pushLog("DEVIL'S GAMBIT: jackpot chance -5% for this round", "bad");
      }

      // UNDERVERSE combo: nullify all negative effects for this reel
      if (underverseReels > 0) {
        totalLoss = 0;
        // Also undo the dgPenalty bump we may have queued above
        if (bossActive("devils_gambit") && !skipStacks) {
          setDgPenalty(p => Math.max(0, p - 5));
        }
        pushLog("UNDERVERSE: negative effects nullified", "good");
        setFlavor({ id: Date.now(), text: "This is the Underverse.", tier: "sick" });
      }


      // REFRACTION: cashback / wagerback on loss
      if (refr === "cashback" && totalLoss > 0) {
        totalLoss *= 0.5;
        pushLog("REFRACTION: cashback halved your loss", "good");
      }
      if (refr === "wagerback" && totalLoss > 0) {
        totalLoss = Math.max(0, totalLoss - stake);
        pushLog("REFRACTION: wager refunded", "good");
      }

      if (backfire) totalLoss = stake * 2;
      newMoney = baseMoney - totalLoss;
      delta = -totalLoss;

      if (totalLoss > 0) setShake(n => n + 1);
      // Winner Stays On: any reel loss wipes added slots
      if (totalLoss > 0 && addedSlots > 0 && !skipStacks) {
        setAddedSlots(0);
        pushLog("WINNER STAYS ON broken — added slots lost", "bad");
      }
      setFloater({ id: Date.now(), amount: delta, kind: totalLoss > 0 ? "bad" : "good" });
      const willBankrupt = newMoney < effMinWager;
      if (totalLoss > 0) {
        sfx.cancel();
        window.dispatchEvent(new CustomEvent("jl:pulse", { detail: { intensity: willBankrupt ? 0.9 : 0.55, color: "255,60,60" } }));
        setFlavor({ id: Date.now(), text: flavorPick(willBankrupt ? FLAVOR.miss : FLAVOR.bad), tier: willBankrupt ? "miss" : "bad" });
      } else if (nearMiss) {
        window.dispatchEvent(new CustomEvent("jl:pulse", { detail: { intensity: 0.4, color: "255,180,60" } }));
      }

      pushLog(`${nearMiss ? "Near miss" : "Lost"}. ${totalLoss > 0 ? `-${fmt(totalLoss)}` : "no loss"} (${final.join(" ")})`, totalLoss > 0 ? "bad" : "info");
    }

    if (!skipStacks && delta > 0 && has("winnerstayson") && addedSlots < 5 && Math.random() < 0.35) {
      setAddedSlots(count => count + 1);
      pushLog(`WINNER STAYS ON · +1 reel (${addedSlots + 1}/5)`, "good");
    }

    // Refraction payout and credit buffs
    if (refr === "mult" && delta > 0) {
      const bonus = delta * 0.5;
      newMoney += bonus;
      delta += bonus;
      pushLog(`REFRACTION: +50% payout (+${fmt(bonus)})`, "good");
    }
    if (!skipStacks && refr === "credit" && delta > 0) {
      setCredits(c => c + 2);
      pushLog("REFRACTION: +2 credits", "good");
    }

    // Playing God: free credit when chosen slot matches chosen digit

    if (!skipStacks && has("playinggod") && pgSlot !== null && pgDigit !== null && pgSlot !== disabledSlot && pgSlot < final.length && final[pgSlot] === pgDigit) {
      setCredits(c => c + 1);
      pushLog(`PLAYING GOD! Slot ${pgSlot + 1} = ${pgDigit}. +1 credit`, "good");
    }




    const trial = encounter?.trial;
    const eventSpin = trial === "fresh_wagers" || trial === "rank"
      ? campaignSpin(campaignStyle, stake, baseMoney, delta > 0, Boolean(opts?.isBite))
      : null;
    if (eventSpin) setCampaignStyle(eventSpin.style);

    if (!skipStacks) {
      const next = { ...arcade, readyAt: { ...arcade.readyAt } };
      const won = delta > 0;
      if (next.rhythm && has("rhythm") && won) {
        delta *= 1.25;
        next.rhythm = false;
        pushLog("FRIDAY NIGHT PERFECT · +25% payout", "good");
      }
      if (has("nohit")) {
        if (won && next.winPair) {
          delta *= 1.3;
          pushLog("NO HIT, NO CLIP · +30% payout", "good");
        }
        next.winPair = won && !next.winPair;
      }
      if (has("bones")) {
        if (won && next.bones) {
          delta *= 1 + next.bones * 0.15;
          pushLog(`BONE LEDGER · ${next.bones} bones cashed in`, "good");
          next.bones = 0;
        } else if (!won) {
          next.bones = Math.min(5, next.bones + 1);
        }
      }
      if (has("style") && won && !next.stylePaid) {
        if (next.styleBands === 7) {
          delta *= 2;
          next.stylePaid = true;
          pushLog("S-RANK! · DOUBLE PAYOUT", "good");
        } else {
          next.styleBands |= wagerBand(stake, baseMoney);
          if (next.styleBands === 7) pushLog("S-RANK READY · Next jackpot pays double", "good");
        }
      }
      if (has("strawberry") && next.berries < 3 && activeVals.includes(2)) {
        next.berries += 1;
        if (next.berries === 3) {
          setCredits(c => c + 2);
          pushLog("STRAWBERRY ROUTE · +2 credits", "good");
        }
      }
      if (next.wildReel !== null && has("wild")) next.readyAt.wild = round.level + 3;
      if (next.orbitalDigit !== null && has("orbital")) next.readyAt.orbital = round.level + 3;
      if (next.encore && has("encore")) next.readyAt.encore = round.level + 3;
      if (opts?.target?.strike) {
        const line = { hit: "ORBITAL STRIKE · Target hit", fizzle: "ORBITAL STRIKE · Signal lost", backfire: "ORBITAL STRIKE · Backfire at 2× the wager" }[opts.target.strike];
        pushLog(line, backfire ? "bad" : opts.target.strike === "hit" ? "good" : "info");
      }
      next.wildReel = null;
      next.orbitalDigit = null;
      next.encore = false;
      delta *= opts?.target?.factor ?? 1;
      if (opts?.encoreFinal) {
        const bonus = basicPayout(opts.encoreFinal, null) / 2;
        delta += bonus;
        pushLog(bonus ? `ENCORE · +${fmt(bonus)}` : "ENCORE · No payout and no loss", bonus ? "good" : "info");
      }

      if (next.overtime) {
        next.overtime = { ...next.overtime, remaining: next.overtime.remaining - 1, won: next.overtime.won || won };
      }
      setArcade(next);
    }

    if (trial === "fresh_wagers" && eventSpin?.repeated && delta > 0) {
      delta *= 0.75;
      pushLog("FRESH MOVES · Repeated band cut the payout by 25%", "bad");
    }
    newMoney = Math.round((baseMoney + delta) * 100) / 100;
    setFloater({ id: Date.now(), amount: newMoney - baseMoney, kind: delta < 0 ? "bad" : "good" });

    if (has("indiecross") && !skipStacks) {
      setIndiePicking(true);
    }

    if (newMoney < baseMinWager) {
      const reviveAmt = hasCombo(comboInvDet) ? 500 : baseMinWager;
      if (extraLives > 0) {
        setExtraLives(x => x - 1);
        newMoney = reviveAmt;
        if (hasCombo(comboInvDet)) triggerCombo(comboInvDet);
        pushLog(`EXTRA LIFE! Revived with ${fmt(reviveAmt)}. (${extraLives - 1} left)`, "good");
      } else if (has("determination") && !revived) {
        setRevived(true);
        newMoney = reviveAmt;
        if (hasCombo(comboInvDet)) triggerCombo(comboInvDet);
        pushLog(`DETERMINATION! Revived with ${fmt(reviveAmt)}`, "good");
      } else {
        setMoney(Math.max(0, newMoney));
        pushLog(`Below ${fmt(baseMinWager)} — can't afford another spin`, "bad");
        setPhase("lost");
        return;
      }
    }

    setMoney(newMoney);

    // Hallucination only lasts for one spin
    if (hallucinationActive) setHallucinationActive(false);
    // Underverse: each spin (not a Bite re-settle) consumes one charge
    if (underverseReels > 0 && !opts?.isBite) {
      setUnderverseReels(n => Math.max(0, n - 1));
    }
    // Overwrite disabled slot only lasts one spin
    if (disabledSlot !== null && !opts?.isBite) setDisabledSlot(null);
    // Quantum consumed
    if (qMult > 1 || quantumArmed) setQuantumArmed(false);


    // Snapshot so Bite can re-settle
    const canBite = !opts?.encoreFinal && !opts?.target?.strike && opts?.target?.factor !== 0.5 && disabledSlot === null && !arcade.overtime;
    setLastSpinPreMoney(canBite ? baseMoney : null);
    setLastSpinFinal(canBite ? final : null);
    setLastSpinWager(canBite ? stake : null);

    if (arcade.overtime) {
      if (arcade.overtime.remaining <= 1) {
        const won = arcade.overtime.won || delta > 0;
        const rockBonus = won ? rockAndStoneBonus(newMoney) : 0;
        openShop(won ? arcade.overtime.reward + rockBonus + 6 : 0, won ? "LAP TWO CLEAR" : "LAP TWO FAILED · Round credits forfeited");
        setArcade(a => ({ ...a, overtime: null }));
      }
      return;
    }
    const bands = eventSpin?.style.winningBands ?? campaignStyle.winningBands;
    if (metCampaignGoal(newMoney, round.goal, trial, bands)) {
      clearRound(newMoney);
    } else if (bossActive("last_reel") && spinsThisRound + 1 >= 10 && !opts?.isBite) {
      // Used the final allowed spin without hitting goal — boss wins.
      setDeadlineLoss(true);
      pushLog(trial === "rank" ? "P-RANK FAILED · Both targets are required" : "LAST REEL · Out of spins", "bad");
      setPhase("lost");
    }
  }


  function roundReward(balance: number) {
    return 5 + Math.floor(Math.max(0, balance - round.goal) / 100);
  }

  function rockAndStoneBonus(balance: number) {
    if (!has("rock") || balance * 10 < round.goal * 11) return 0;
    pushLog("ROCK AND STONE · +2 credits", "good");
    return 2;
  }

  function openShop(reward: number, message = "GOAL HIT") {
    setPhase("cleared");
    setShopEntryCredits(credits);
    setIndiePicking(false);
    setCredits(c => c + reward);
    pushLog(reward ? `${message} · +${reward} credits` : message, reward ? "good" : "bad");
    rollShop();
    transitionTimer.current = setTimeout(() => setPhase("shop"), 500);
  }

  function clearRound(balance: number) {
    if (finaleFight) {
      const reward = roundReward(balance) + rockAndStoneBonus(balance);
      setCredits(c => c + reward);
      setShopEntryCredits(credits);
      setIndiePicking(false);
      setPhase("victory");
      return;
    }
    if (has("lap") && !arcade.lapUsed) {
      setLapReward(roundReward(balance));
      setPhase("lap");
    } else {
      openShop(roundReward(balance) + rockAndStoneBonus(balance));
    }
  }

  function chooseTarget(value: number) {
    if (!targetPicker || !has(targetPicker) || surgeUsed(targetPicker)) return;
    captureSnapshot(CHIP_BY_ID[targetPicker].name);
    if (targetPicker === "wild") {
      setArcade(a => ({ ...a, wildReel: value }));
      pushLog(`REEL IS WILD · Reel ${value + 1} armed`, "info");
    } else {
      setArcade(a => ({ ...a, orbitalDigit: value }));
      pushLog(`ORBITAL STRIKE · Digit ${value} marked`, "info");
    }
    setTargetPicker(null);
  }

  function startLap() {
    if (phase !== "lap") return;
    setArcade(a => ({ ...a, lapUsed: true, overtime: { remaining: 3, won: false, reward: lapReward } }));
    setPhase("play");
    pushLog("LAP TWO · One win in three spins", "info");
  }

  // ----- Surge activation -----
  function activateSurge(id: AbilityId) {
    if (!has(id) || surgeUsed(id) || spinLock.current || phase !== "play" || indiePicking || bitingMode) return;
    if (id === "lap" || (id === "inkingmistake" && encounter?.trial === "loadout")) return;
    if (id === "quantum") {
      captureSnapshot("Quantum Immortality");
      setQuantumArmed(true);
      setUsedSurges(used => [...used, id]);
      pushLog("QUANTUM ARMED · Pull to preview three timelines", "info");
      return;
    }
    if (id === "rhythm") {
      captureSnapshot("Friday Night Perfect");
      setUsedSurges(used => [...used, id]);
      setRhythmOpen(true);
      return;
    }
    if (id === "wild" || id === "orbital") {
      setTargetPicker(id);
      return;
    }
    if (id === "encore") {
      captureSnapshot("Encore, Encore");
      setArcade(a => ({ ...a, encore: true }));
      pushLog("ENCORE ARMED · Win for a free spin", "info");
      return;
    }
    // Match the marquee flash to the chip
    const surgeLampColors: Partial<Record<AbilityId, string>> = {
      overwrite: "170,90,255",     // purple
      reset: "255,220,80",         // gold
      bite: "255,60,80",           // red
      basics: "90,230,120",        // green
      hallucination: "255,110,200", // pink
      inkingmistake: "80,220,255", // cyan
      finale: "255,180,60",        // orange
      rhythm: "236,160,172",
      orbital: "154,220,170",
      encore: "165,211,207",
      wild: "243,210,134",
      quantum: "165,211,207",
    };
    const ac = surgeLampColors[id];
    if (ac) window.dispatchEvent(new CustomEvent("jl:pulse", { detail: { color: ac, intensity: 0.65 } }));
    if (id === "reset") {
      if (!resetSnapshot) {
        pushLog("RESET: no action to undo yet", "bad");
        return;
      }
      applyReset();
      return;
    }
    if (id === "bite") {
      if (!lastSpinFinal || lastSpinPreMoney === null) {
        pushLog("Bite needs a spin first", "bad");
        return;
      }
      setBitingMode(true);
      pushLog("BITE armed — pick a reel to chomp", "info");
      return;
    }
    if (id === "basics") {
      const comboDisc = COMBOS.find(c => c.id === "disciplined")!;
      captureSnapshot("Basics In Behavior");
      setMathAttemptsLeft(hasCombo(comboDisc) ? 2 : 1);
      setMathChallenge(pickMathProblem());
      setMathInput("");
      setMathFeedback(null);
      return;
    }
    if (id === "hallucination") {
      if (hallucinationUses >= 2) return;
      captureSnapshot("Hallucination");
      setHallucinationActive(true);
      setHallucinationUses(u => u + 1);
      const remaining = 2 - (hallucinationUses + 1);
      pushLog(`HALLUCINATION! Min wager $10 for next reel. (${remaining} use${remaining === 1 ? "" : "s"} left this round)`, "good");
      setFlavor({ id: Date.now(), text: "Less is more?", tier: "good" });
      sfx.success();
      return;
    }
    if (id === "overwrite") {
      setShowOverwrite(true);
      return;
    }
    if (id === "inkingmistake") {
      setShowInkingDyes(true);
      return;
    }
    if (id === "finale") {
      captureSnapshot("Finale");
      // Refresh all cooldowns
      setUsedSurges([]);
      setHallucinationUses(0);
      setMathAttemptsLeft(1);
      setMathChallenge(null);
      setMathInput("");
      setMathFeedback(null);
      setFinaleAvailableLevel(round.level + 5);
      setArcade(a => ({ ...a, readyAt: { wild: round.level, encore: round.level, orbital: round.level } }));
      pushLog("FINALE! All ability cooldowns refreshed", "good");
      setFlavor({ id: Date.now(), text: "WOPOOO", tier: "sick" });
      sfx.success();
      return;
    }
  }


  // ----- Inking Mistake: pick a dye, grant a random chip for this round -----
  function pickDye(_color: string) {
    captureSnapshot("Inking Mistake");
    // Pool: any ability not already owned and not already temp
    const pool = ABILITIES
      .map(a => a.id)
      .filter(id => id !== "inkingmistake" && !owned.includes(id) && !tempAbilities.includes(id) && !restriction(id));
    if (pool.length === 0) {
      pushLog("Inking Mistake: every chip is already yours", "info");
      setShowInkingDyes(false);
      setUsedSurges(u => [...u, "inkingmistake"]);
      return;
    }
    const granted = pool[Math.floor(Math.random() * pool.length)];
    const ga = ABILITIES.find(a => a.id === granted)!;
    setTempAbilities(t => [...t, granted]);
    setUsedSurges(u => [...u, "inkingmistake"]);
    setShowInkingDyes(false);

    // 50/50 audio gimmick
    const useNitro = Math.random() < 0.5;
    setInkingTrack(useNitro ? "nitro" : "inking");
    setInkingTrigger(n => n + 1);

    setDiscoveredAbilities(d => {
      if (d.includes(granted)) return d;
      const next = [...d, granted];
      try { window.localStorage.setItem("jl_discovered_abilities", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
    pushLog(`INKING MISTAKE! Gained ${ga.name} for this round`, "good");
    setFlavor({ id: Date.now(), text: "You got lost.", tier: "sick" });
    sfx.success();
  }

  // Overwrite actions (each consumes the surge)
  function overwriteMoney(deltaPct: number) {
    captureSnapshot("Overwrite (Money)");
    const change = Math.floor(money * (deltaPct / 100));
    setMoney(m => Math.max(0, m + change));
    setUsedSurges(u => [...u, "overwrite"]);
    setShowOverwrite(false);
    pushLog(`OVERWRITE: money ${change >= 0 ? "+" : ""}${fmt(change)}.`, change >= 0 ? "good" : "bad");
    sfx.success();
  }
  function overwriteGoal(deltaPct: number) {
    captureSnapshot("Overwrite (Goal)");
    setRound(r => ({ ...r, goal: Math.max(1, Math.floor(r.goal * (1 + deltaPct / 100))) }));
    setUsedSurges(u => [...u, "overwrite"]);
    setShowOverwrite(false);
    pushLog(`OVERWRITE: goal ${deltaPct >= 0 ? "+" : ""}${deltaPct}%.`, deltaPct < 0 ? "good" : "bad");
    sfx.success();
  }
  function overwriteDisableSlot(idx: number) {
    captureSnapshot("Overwrite (Slot)");
    setDisabledSlot(idx);
    setUsedSurges(u => [...u, "overwrite"]);
    setShowOverwrite(false);
    pushLog(`OVERWRITE: slot ${idx + 1} disabled for next spin`, "good");
    sfx.success();
  }

  // Quantum: player picks an outcome from the 3 simulations
  function quantumPick(idx: number) {
    if (!quantumSims) return;
    captureSnapshot("Quantum Spin");
    const chosen = quantumSims[idx];
    const allPositive = quantumSims.every(isPositiveOutcome);
    setQuantumSims(null);
    if (allPositive) pushLog("QUANTUM 4× · All timelines positive", "good");
    playSpin(chosen, refractionLast, allPositive ? 4 : 1);
  }



  function submitMath() {
    if (!mathChallenge) return;
    const v = Number(mathInput.trim());
    if (!mathInput.trim() || !Number.isFinite(v)) { setMathFeedback("Enter a number."); return; }
    if (v === mathChallenge.a) {
      captureSnapshot("Basics (Correct)");

      setMathBoostActive(true);
      setUsedSurges(u => [...u, "basics"]);
      setMathChallenge(null);
      setMathAttemptsLeft(1);
      pushLog("BASICS! 3x earnings / loss ÷3 this round", "good");
      setFlavor({ id: Date.now(), text: "Don't eat ### in the halls!!!", tier: "sick" });
      sfx.success();
    } else {
      const left = mathAttemptsLeft - 1;
      if (left > 0) {
        // Disciplined combo: give one retry with a fresh problem
        setMathAttemptsLeft(left);
        setMathFeedback(`Wrong! DISCIPLINED gives you 1 more chance. Try this:`);
        setMathInput("");
        setMathChallenge(pickMathProblem());
        sfx.cancel();
        pushLog("DISCIPLINED! Second chance granted", "info");
      } else {
        setMathFeedback(`Wrong. (Correct: ${mathChallenge.a})`);
        setUsedSurges(u => [...u, "basics"]);
        setMathChallenge(null);
        setMathAttemptsLeft(1);
        sfx.cancel();
        pushLog("Basics failed — no boost", "bad");
      }
    }
  }

  function biteReel(index: number) {
    if (!bitingMode || !lastSpinFinal || lastSpinPreMoney === null || lastSpinWager === null || index >= lastSpinFinal.length) return;
    captureSnapshot("Bite");
    const cur = lastSpinFinal[index];

    const next = (cur + rng(1, 9)) % 10;
    const newFinal = [...lastSpinFinal];
    newFinal[index] = next;

    setBitingMode(false);
    setUsedSurges(u => [...u, "bite"]);
    setBiteFxReel({ id: Date.now(), index });
    setReels(newFinal);
    sfx.spray(2);
    pushLog(`BITE! Reel ${index + 1}: ${cur} → ${next}`, "good");

    // Re-settle using the pre-spin snapshot so the new outcome replaces the old.
    settleSpin(newFinal, { overrideMoney: lastSpinPreMoney, originalWager: lastSpinWager, skipStacks: true, isBite: true });
    setTimeout(() => setBiteFxReel(null), 800);
  }

  useEffect(() => {
    setWager(w => Math.max(effMinWager, Math.min(Math.floor(money), w)));
  }, [money, effMinWager]);

  const progressPct = useMemo(() => {
    const start = round.roundStartMoney;
    const goalDelta = round.goal - start;
    if (goalDelta <= 0) return 100;
    return Math.max(0, Math.min(100, ((money - start) / goalDelta) * 100));
  }, [money, round]);

  function resetRun(mode: CampaignId | null = campaign) {
    if (transitionTimer.current !== null) clearTimeout(transitionTimer.current);
    setShopEntryCredits(null);
    setCampaign(mode);
    setShowCampaignMenu(false);
    setCampaignStyle(INITIAL_STYLE);
    setSacrificeChoices([]);
    setLoadout([]);
    setDeadlineLoss(false);
    setMoney(STARTING_MONEY);
    setCredits(0);
    setWager(MIN_WAGER);
    setReels([0, 0, 0]);
    setSpinning(false);
    setPhase("play");
    setRound(newRound(1, STARTING_MONEY, mode));
    setOwned([]);
    setShop([]);
    setJackpotBoost(0);
    setProtectedRounds(0);
    setRevived(false);
    setPickedDigit(null);
    setSavedSlot(null);
    setIndiePicking(false);
    setExtraLives(0);
    setUsedSurges([]);
    setBitingMode(false);
    setMathBoostActive(false);
    setHallucinationActive(false);
    setHallucinationUses(0);
    setMathAttemptsLeft(1);
    setMathChallenge(null);
    setMathInput("");
    setMathFeedback(null);
    setLastSpinPreMoney(null);
    setLastSpinFinal(null);
    setLastSpinWager(null);
    setActiveBosses([]);
    setDisabledAbility(null);
    setDgPenalty(0);
    setSpinsThisRound(0);
    setShowBossBanner(false);
    setAddedSlots(0);
    setPgSlot(null);
    setPgDigit(null);
    setDisabledSlot(null);
    setShowOverwrite(false);
    setQuantumArmed(false);
    setQuantumSims(null);
    setShowInkingDyes(false);
    setTempAbilities([]);
    setFinaleAvailableLevel(1);
    setUnderverseReels(0);
    setUnderverseTriggered(false);
    setResetSnapshot(null);
    setRefractionLast(null);
    setArcade(freshArcadeChips());
    setTargetPicker(null);
    setRhythmOpen(false);
    setLapReward(0);
    setStrikeFlash(0);
    setSelectedShopChip(null);
    setDebugChip("");
    setBiteFxReel(null);
    setFloater(null);
    setFlavor(null);
    setLastJackpot(null);

    setLog([{ id: Date.now(), text: mode ? CAMPAIGNS[mode].name + " · Round 1" : "New run · Pull the lever", kind: "info" }]);



  }

  function continueEndless() {
    setCampaign(null);
    setActiveBosses([]);
    setDisabledAbility(null);
    setLoadout([]);
    setCampaignStyle(INITIAL_STYLE);
    rollShop();
    setPhase("shop");
  }

  return (
    <div className="min-h-screen w-full px-4 py-6 md:px-8">
      <MusicPlayer ownsOverwrite={owned.includes("overwrite")} inkingTrigger={inkingTrigger} inkingTrack={inkingTrack} />
      {/* Top bar */}
      <header className="cabinet-marquee mx-auto mb-6 flex max-w-6xl flex-col items-center gap-2 text-center">
        <div className="marquee-lights h-2 w-48" />
        <h1 className="text-2xl md:text-4xl neon-text-yellow tracking-widest">JACKPOT LEVERS</h1>
        <div className="marquee-lights h-2 w-48" />
        {campaign && <div className="campaign-tag">{CAMPAIGNS[campaign].name} · {round.level}/{FINAL_ROUND}</div>}
        {phase === "play" && !showBossBanner && round.level === 1 && spinsThisRound === 0 && (
          <button className="pixel-btn px-3 py-2 text-[10px]" onClick={() => setShowCampaignMenu(true)}>Campaigns</button>
        )}
      </header>

      {/* Book of Chems — fixed top-right */}
      <button
        onClick={() => setShowBook(true)}
        className="pixel-btn fixed right-4 top-4 z-40 flex items-center gap-2 px-3 py-2 text-xs"
        aria-label="Open Book of Chems"
      >
        <BookOpen size={16} />
        <span className="hidden sm:inline">CHEMS</span>
      </button>

      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="space-y-4">
          <div className="pixel-panel rounded-md p-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
              <Stat label="Money" value={fmt(money)} klass="neon-text-green" bumpKey={coinPop} />
              <Stat label="Wager" value={fmt(wager)} klass="neon-text-yellow" />
              <Stat label="Goal" value={fmt(round.goal)} klass="neon-text-pink" />
              <Stat label="Round" value={`${round.level}${bossRound ? " ★BOSS" : ""}  (x${round.multiplier})`} klass={bossRound ? "neon-text-red" : "neon-text-cyan"} />
              <Stat label="Credits" value={String(credits)} klass="neon-text-yellow" />
              <Stat label="Lives" value={`${extraLives}/3${has("determination") && !revived ? "+D" : ""}`} klass="neon-text-purple" />
            </div>
            <div className="mt-3">
              <div className="font-display text-sm text-muted-foreground">Progress to goal</div>
              <div className="mt-1 h-4 w-full overflow-hidden border-4 border-border bg-secondary">
                <div
                  className="progress-fill h-full transition-[width] duration-300 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
            {encounter && (
              <div className="campaign-hud mt-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-pixel text-xs neon-text-yellow">{encounter.name}</div>
                  {bossActive("last_reel") && <span className="font-display text-lg neon-text-yellow">{Math.max(0, 10 - spinsThisRound)} / 10 spins left</span>}
                </div>
                <p className="font-display text-lg">{encounter.rule}</p>
                {encounter.trial === "rank" && (
                  <div role="status" className="font-display text-base">
                    <p>{money >= round.goal ? "✓ Cash goal reached" : `${fmt(round.goal - money)} to the cash goal`}</p>
                    <p>Winning bands · {WAGER_BANDS.map((band, index) => `${campaignStyle.winningBands & (1 << index) ? "✓ " : ""}${band}`).join(" · ")}</p>
                  </div>
                )}
                {encounter.trial === "fresh_wagers" && (
                  <p className="font-display text-base">Previous band · {campaignStyle.lastBand ? WAGER_BANDS[Math.log2(campaignStyle.lastBand)] : "None"}</p>
                )}
                {(encounter.trial === "rank" || encounter.trial === "fresh_wagers") && (
                  <p className="font-display text-base neon-text-cyan">Current wager · {WAGER_BANDS[Math.log2(wagerBand(wager, money))]}</p>
                )}
                {encounter.trial === "sacrifice" && disabledAbility && <p className="font-display text-base neon-text-purple">Sacrificed · {CHIP_BY_ID[disabledAbility].name}</p>}
              </div>
            )}
            {!encounter && forecast && <div className="campaign-tag mt-3">Round {forecast.round} · {forecast.name}</div>}
            {!encounter && activeBosses.length > 0 && (
              <div className="mt-3 rounded-sm border-4 p-3" style={{ borderColor: "var(--neon-red)", background: "color-mix(in srgb, var(--neon-red) 12%, var(--jl-secondary))" }}>
                <div className="font-pixel text-sm neon-text-red flex items-center gap-2">
                  ★ BOSS ROUND
                  {bossActive("last_reel") && (
                    <span className="ml-auto font-display text-xs neon-text-yellow">Spins left: {Math.max(0, 10 - spinsThisRound)}/10</span>
                  )}
                </div>
                <div className="mt-2 flex flex-col gap-2">
                  {activeBosses.map(bid => {
                    const b = bossById(bid);
                    return (
                      <div key={bid} className="font-display text-sm">
                        <span className="font-pixel" style={{ color: b.color }}>{b.name}</span>
                        <span className="text-muted-foreground"> — {b.description}</span>
                        {bid === "defunct" && disabledAbility && (
                          <span className="ml-2 neon-text-purple">
                            (Disabled: {ABILITIES.find(a => a.id === disabledAbility)?.name})
                          </span>
                        )}
                        {bid === "devils_gambit" && dgPenalty > 0 && (
                          <span className="ml-2 neon-text-red">(-{dgPenalty}% so far)</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>


          <div className="pixel-panel rounded-md p-3 sm:p-6"><div key={`shake-${shake}`} className={`rounded-md ${shake ? "animate-shake" : ""}`}>
            <div className="relative mx-auto max-w-xl">
              <div className="mb-3 rounded-sm border-4 border-border bg-secondary p-3">
                <div className="flex items-end justify-between gap-2">
                  <div className="font-display text-sm text-muted-foreground">Jackpot Roll</div>
                  <div className="font-pixel text-lg neon-text-yellow">{(effJackpotChance * 100).toFixed(1)}%</div>
                </div>
                <div className="mt-2 h-3 w-full overflow-hidden border-2 border-border bg-background">
                  <div
                    className="h-full transition-[width] duration-300 ease-out"
                    style={{
                      width: `${Math.min(100, effJackpotChance * 100 * 2)}%`,
                      background: "var(--neon-yellow)",
                      boxShadow: "inset 0 -2px 0 0 color-mix(in oklab, black 30%, transparent)",
                    }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-display text-xs text-muted-foreground">
                  <span>Base {(baseJackpotChance * 100).toFixed(1)}%</span>
                  {progressBonus > 0.001 && (
                    <span className="neon-text-cyan">Catch-up +{(progressBonus * 100).toFixed(1)}%</span>
                  )}
                  {riskBonus > 0.001 && (
                    <span className="neon-text-yellow">Risk +{(riskBonus * 100).toFixed(1)}%</span>
                  )}
                  {jackpotBoost > 0 && <span className="neon-text-pink">Ringer +{jackpotBoost.toFixed(0)}%</span>}
                  {has("minceraft") && pickedDigit !== null && (
                    <span className="neon-text-green">Minceraft: lucky {pickedDigit} (+15% per reel)</span>
                  )}
                  {has("idle") && protectedRounds > 0 && (
                    <span className="neon-text-cyan">Protected ({protectedRounds})</span>
                  )}
                </div>
              </div>

              {floater && (
                <div
                  key={floater.id}
                  className="animate-float-up pointer-events-none absolute left-1/2 top-20 z-10 font-pixel text-2xl"
                  style={{ color: floater.kind === "good" ? "var(--neon-green)" : "var(--neon-red)" }}
                >
                  {floater.amount >= 0 ? "+" : ""}{fmt(floater.amount)}
                </div>
              )}
              {flavor && (
                <div
                  key={flavor.id}
                  className="animate-flavor pointer-events-none absolute left-1/2 top-1/2 z-20 w-full px-2 text-center font-pixel text-base sm:text-2xl md:text-3xl"
                  style={{
                    color:
                      flavor.tier === "sick" ? "var(--neon-pink)" :
                      flavor.tier === "good" ? "var(--neon-yellow)" :
                      flavor.tier === "ok" ? "var(--neon-cyan)" :
                      flavor.tier === "bad" ? "var(--neon-red)" :
                      "var(--neon-purple)",
                    textShadow: "3px 3px 0 black, -2px -2px 0 black, 2px -2px 0 black, -2px 2px 0 black",
                    transform: "translate(-50%, -50%) rotate(-6deg)",
                  }}
                  onAnimationEnd={() => setFlavor(null)}
                >
                  {flavor.text}
                </div>
              )}
              {arcade.overtime && (
                <div className="arcade-status mb-3" role="status">
                  LAP TWO · {arcade.overtime.remaining} spins left · {arcade.overtime.won ? "Reward secured" : "Win one to keep your reward"}
                </div>
              )}
              {(arcade.wildReel !== null || arcade.orbitalDigit !== null || arcade.encore) && (
                <div className="arcade-status mb-3" role="status">
                  {arcade.wildReel !== null && <span>Wild reel {arcade.wildReel + 1}</span>}
                  {arcade.orbitalDigit !== null && <span><Crosshair size={16} aria-hidden="true" /> Target {arcade.orbitalDigit}</span>}
                  {arcade.encore && <span>Encore armed</span>}
                </div>
              )}
              <div
                className="reel-bank relative grid gap-1 p-2 sm:gap-3 sm:p-4"
                data-jackpot={lastJackpot !== null}
                style={{ gridTemplateColumns: `repeat(${reelCount}, minmax(0, 1fr))` }}
              >
                {lastJackpot !== null && <JackpotSparks key={coinPop} />}
                {strikeFlash > 0 && <div key={strikeFlash} className="orbital-strike" aria-hidden="true" onAnimationEnd={() => setStrikeFlash(0)} />}
                {reels.slice(0, reelCount).map((d, i) => {
                  const locked = savedSlot?.index === i;
                  const biteHere = biteFxReel?.index === i;
                  const isDisabledSlot = disabledSlot === i;
                  const isPgSlot = has("playinggod") && pgSlot === i;
                  return (
                    <div
                      key={i}
                      className={`slot-cell relative ${reelCount > 5 ? "h-16 sm:h-20" : "h-20 sm:h-28"} overflow-hidden ${arcade.orbitalDigit === d && reelStatus[i] === "stopped" && !isDisabledSlot && spinning ? "orbital-target" : ""} ${bitingMode ? "bite-target" : ""} ${biteHere ? "bite-fx" : ""}`}
                      style={{
                        ...(locked ? { boxShadow: "inset 0 0 0 4px var(--neon-purple), inset 0 6px 0 0 color-mix(in oklab, white 60%, transparent), inset 0 -6px 0 0 color-mix(in oklab, black 25%, transparent)" } : {}),
                        ...(isDisabledSlot ? { opacity: 0.4, filter: "grayscale(1)" } : {}),
                        ...(isPgSlot ? { boxShadow: "inset 0 0 0 4px var(--neon-cyan)" } : {}),
                      }}
                    >

                      <ReelFace digit={d} motion={reelStatus[i] ?? "stopped"} />
                      {biteHere && (
                        <span key={biteFxReel?.id} className="bite-mark">CHOMP!</span>
                      )}
                      {locked && (
                        <div className="absolute bottom-0 left-0 right-0 bg-[var(--neon-purple)] text-center font-pixel text-[8px] text-white">
                          LOCKED
                        </div>
                      )}
                      {bitingMode && (
                        <button
                          onClick={() => biteReel(i)}
                          className="absolute inset-0 flex items-center justify-center bg-[var(--neon-pink)]/30 font-pixel text-xs text-white hover:bg-[var(--neon-pink)]/60"
                          aria-label={`Bite reel ${i + 1}`}
                        >
                          BITE {d}
                        </button>
                      )}
                      {indiePicking && i < (lastSpinFinal?.length ?? reelCount) && (
                        <button
                          onClick={() => {
                            setSavedSlot({ index: i, value: d });
                            setIndiePicking(false);
                            pushLog(`Indie Cross: saved ${d} on reel ${i + 1}`, "info");
                          }}
                          className="absolute inset-0 flex items-center justify-center bg-[var(--neon-purple)]/40 font-pixel text-xs text-white hover:bg-[var(--neon-purple)]/70"
                        >
                          SAVE {d}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              {bitingMode && (
                <div className="mt-2 flex items-center justify-between font-display text-sm">
                  <span className="neon-text-pink">BITE armed — pick any reel to chomp & reroll.</span>
                  <button className="pixel-btn px-2 py-1 text-[10px]" onClick={() => { setBitingMode(false); pushLog("Bite cancelled", "info"); }}>Cancel</button>
                </div>
              )}
              {indiePicking && (
                <div className="mt-2 flex items-center justify-between font-display text-sm">
                  <span className="neon-text-purple">Indie Cross: tap a reel to save its number for next spin.</span>
                  <button className="pixel-btn px-2 py-1 text-[10px]" onClick={() => setIndiePicking(false)}>Skip</button>
                </div>
              )}

              <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <label htmlFor="spin-wager" className="font-display text-sm text-muted-foreground">Wager</label>
                  <div className="flex items-center gap-2">
                    <button
                      className="pixel-btn px-3 py-2 text-xs"
                      onClick={() => setWager(w => clampWager(w - wagerStep))}
                      disabled={spinning || phase !== "play"}
                    >-{hallucinationActive ? 10 : 100}</button>
                    <input
                      id="spin-wager"
                      type="number"
                      inputMode="numeric"
                      value={wager}
                      min={effMinWager}
                      max={Math.floor(money)}
                      onChange={event => setWager(clampWager(Number(event.target.value) || 0))}
                      className="w-full border-4 border-border bg-input px-2 py-2 text-center font-pixel text-sm text-foreground"
                      disabled={spinning || phase !== "play"}
                    />
                    <button
                      className="pixel-btn px-3 py-2 text-xs"
                      onClick={() => setWager(w => clampWager(w + wagerStep))}
                      disabled={spinning || phase !== "play"}
                    >+{hallucinationActive ? 10 : 100}</button>
                  </div>
                </div>
                <button
                  key={`lever-${leverPull}`}
                  className={`pixel-btn cabinet-lever flex min-h-14 items-center justify-center gap-2 self-end px-4 py-2 text-sm ${leverPull ? "animate-lever" : ""}`}
                  onClick={spin}
                  disabled={!canSpin}
                >
                  <CabinetSprite frame="lever" className="lever-art" />
                  {spinning ? "SPIN..." : "PULL LEVER"}
                </button>
              </div>

              {campaign && (
                <p className="mt-2 font-display text-sm text-muted-foreground">
                  Standard miss · {fmt(wager * baseLossRate * (bossActive("high_roller") ? 1.25 : 1))} before chip protection
                </p>
              )}

              {has("minceraft") && phase === "play" && (
                <div className="mt-4">
                  <div className="font-display text-sm text-muted-foreground">
                    Minceraft: pick a lucky number (+15% per reel)
                  </div>
                  <div className="mt-2 grid grid-cols-10 gap-1">
                    {Array.from({ length: 10 }, (_, i) => (
                      <button
                        key={i}
                        onClick={() => setPickedDigit(i)}
                        aria-pressed={pickedDigit === i}
                        disabled={spinning}
                        className="pixel-btn py-1 text-xs"
                        style={{
                          background: pickedDigit === i ? "var(--neon-green)" : undefined,
                          color: pickedDigit === i ? "black" : undefined,
                        }}
                      >{i}</button>
                    ))}
                  </div>
                </div>
              )}

              {has("playinggod") && phase === "play" && (
                <div className="mt-4 rounded-sm border-4 border-border bg-secondary p-3">
                  <div className="font-display text-sm neon-text-cyan">
                    Playing God: pick a reel slot AND a number. Match = +1 credit / spin.
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="font-display text-xs text-muted-foreground">Slot:</span>
                    {Array.from({ length: reelCount }, (_, i) => (
                      <button key={i} className="pixel-btn px-2 py-1 text-[10px]"
                        onClick={() => setPgSlot(i)}
                        aria-pressed={pgSlot === i}
                        disabled={spinning}
                        style={pgSlot === i ? { background: "var(--neon-cyan)", color: "black" } : undefined}
                      >R{i + 1}</button>
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <span className="font-display text-xs text-muted-foreground mr-1">Digit:</span>
                    {Array.from({ length: 10 }, (_, i) => (
                      <button key={i} className="pixel-btn px-2 py-1 text-[10px]"
                        onClick={() => setPgDigit(i)}
                        aria-pressed={pgDigit === i}
                        disabled={spinning}
                        style={pgDigit === i ? { background: "var(--neon-cyan)", color: "black" } : undefined}
                      >{i}</button>
                    ))}
                  </div>
                </div>
              )}

              {(addedSlots > 0 || disabledSlot !== null || quantumArmed) && (
                <div className="mt-3 flex flex-wrap gap-2 font-display text-xs">
                  {addedSlots > 0 && <span className="neon-text-yellow">+{addedSlots} reel slot{addedSlots > 1 ? "s" : ""} (jackpot mult x{1 + addedSlots})</span>}
                  {disabledSlot !== null && <span className="neon-text-purple">Slot {disabledSlot + 1} DISABLED (next spin)</span>}
                  {quantumArmed && <span className="neon-text-cyan">QUANTUM armed — pull to simulate 3 timelines</span>}
                </div>
              )}

            </div>
          </div>

          </div>

          {/* Active chips */}
          <div className="pixel-panel rounded-md p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="font-pixel text-sm neon-text-cyan">YOUR CHIPS</div>
              {activeCombos.length > 0 && (
                <div className="font-display text-sm neon-text-pink">
                  {activeCombos.length} combo{activeCombos.length > 1 ? "s" : ""} active
                </div>
              )}
            </div>
            {owned.length === 0 && tempAbilities.length === 0 ? (
              <p className="font-display text-base text-muted-foreground">Beat a round to open the chip shop</p>
            ) : (
              <div className="grid grid-cols-3 gap-3 md:grid-cols-5">
                {[...owned, ...tempAbilities.filter(t => !owned.includes(t))].map(id => {
                  const a = ABILITIES.find(x => x.id === id)!;
                  const isSurge = a.kind === "surge";
                  const used = surgeUsed(id);
                  const isDisabled = Boolean(restriction(id));
                  const canActivate = isSurge && id !== "lap" && !used && !isDisabled && !spinning && phase === "play"
                    && !indiePicking && !bitingMode && (id !== "bite" || lastSpinFinal !== null)
                    && (id !== "reset" || resetSnapshot !== null)
                    && (id !== "inkingmistake" || encounter?.trial !== "loadout");
                  const status = chipStatus(id);
                  return (
                    <div key={id} className="text-center">
                      <div
                        ref={(el) => { chipRefs.current.set(id, el); }}
                        className={`chip chip-hover ${canActivate ? "surge-ready" : ""} ${isSurge && used ? "surge-used" : ""}`}
                        style={{ "--chip-color": a.color, opacity: isDisabled ? 0.46 : undefined } as CSSProperties}
                        title={a.description}
                      >
                        <ChipFace id={a.id} name={a.name} />
                        {isSurge && id !== "lap" && (
                          <button className="chip-activate" type="button" aria-label={`Activate ${a.name}`}
                            disabled={!canActivate} onClick={() => activateSurge(id)}
                          />
                        )}
                      </div>
                      <div className="mt-1 flex justify-center">
                        <span className={isSurge ? "surge-badge" : "passive-badge"}>{status}</span>
                      </div>

                    </div>
                  );
                })}
              </div>
            )}
            {(mathBoostActive || hallucinationActive || (has("hallucination") && hallucinationUses > 0)) && (
              <div className="mt-3 flex flex-wrap gap-2 font-display text-sm">
                {mathBoostActive && <span className="neon-text-green">BASICS active: 3x earnings / loss ÷3</span>}
                {hallucinationActive && <span className="neon-text-purple">HALLUCINATION armed: min wager $10 for next reel</span>}
                {has("hallucination") && hallucinationUses > 0 && hallucinationUses < 2 && !hallucinationActive && (
                  <span className="neon-text-purple">Hallucination: {2 - hallucinationUses} use left this round</span>
                )}
              </div>
            )}
            {(jackpotBoost > 0 || protectedRounds > 0) && (
              <div className="mt-3 font-display text-sm text-muted-foreground">
                {jackpotBoost > 0 && <span className="mr-3 neon-text-pink">Boost +{jackpotBoost}%</span>}
                {protectedRounds > 0 && <span className="neon-text-cyan">Protected ({protectedRounds})</span>}
              </div>
            )}
          </div>
        </section>

        <aside className="pixel-panel rounded-md p-4">
          <div className="mb-2 font-pixel text-sm neon-text-yellow">LOG</div>
          <ul className="space-y-2" aria-label="Spin log" aria-live="polite" aria-relevant="additions">
            {log.map((l) => (
              <li
                key={l.id}
                className="animate-log-pop font-display text-base leading-tight"
                style={{
                  color:
                    l.kind === "good" ? "var(--neon-green)" :
                    l.kind === "bad" ? "var(--neon-red)" :
                    "var(--jl-muted-foreground)",
                }}
              >
                {"> "}{l.text}
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {/* Combo flyer chips (fixed, animate from chip position to screen center) */}
      {comboFlyers.map((f) => (
        <div
          key={f.key}
          className="combo-flyer"
          style={{
            ["--chip-color"]: f.color,
            ["--jx"]: `${f.dx}px`,
            ["--jy"]: `${f.dy}px`,
            ["--stamp-x"]: f.delay === 0 ? "-49px" : "49px",
            animationDelay: `${f.delay}ms`,
          } as CSSProperties}
        >
          <div
            className="chip"
            style={{ ["--chip-color"]: f.color, width: "100%", height: "100%" } as CSSProperties}
          >
            <ChipFace id={f.abilityId} name={CHIP_BY_ID[f.abilityId].name} />
          </div>
        </div>
      ))}

      {comboFlashes.map((fl) => (
        <div
          key={fl.key}
          className="combo-flash"
          style={{ ["--chip-color"]: fl.color } as CSSProperties}
        />
      ))}

      {/* Book of Chems modal */}
      {showBook && (
        <Overlay onClose={() => setShowBook(false)}>
          <div className="pixel-panel animate-panel-in mx-auto w-full max-w-3xl rounded-md p-6 max-h-[90vh] overflow-y-auto">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl neon-text-pink flex items-center gap-2">
                <BookOpen size={20} /> BOOK OF CHEMS
              </h2>
              <button className="pixel-btn p-2" onClick={() => setShowBook(false)} aria-label="Close">
                <X size={14} />
              </button>
            </div>

            {/* Tabs */}
            <div className="mb-4 flex gap-2">
              <button
                className="pixel-btn px-3 py-2 text-xs"
                onClick={() => setBookTab("combos")}
                style={bookTab === "combos" ? { background: "var(--neon-pink)", color: "black" } : undefined}
              >COMBOS</button>
              <button
                className="pixel-btn px-3 py-2 text-xs"
                onClick={() => setBookTab("abilities")}
                style={bookTab === "abilities" ? { background: "var(--neon-cyan)", color: "black" } : undefined}
              >ABILITIES</button>
            </div>

            {bookTab === "combos" && (
              <>
                <p className="font-display text-base text-muted-foreground mb-4">
                  Own both chips to unlock a combo
                </p>
                <div className="grid gap-3">
                  {COMBOS.map(c => {
                    const active = hasCombo(c);
                    const p1 = ABILITIES.find(a => a.id === c.parts[0])!;
                    const p2 = ABILITIES.find(a => a.id === c.parts[1])!;
                    return (
                      <div
                        key={c.id}
                        className="rounded-sm border-4 border-border p-3"
                        style={{
                          background: active ? "color-mix(in srgb, var(--neon-pink) 18%, var(--jl-secondary))" : "var(--jl-secondary)",
                          opacity: active ? 1 : 0.7,
                        }}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex-1">
                            <div className="font-pixel text-sm flex flex-wrap items-center gap-2" style={{ color: active ? "var(--neon-pink)" : "var(--jl-foreground)", textShadow: "2px 2px 0 black" }}>
                              {c.name}
                              {c.surgeCombo && <span className="surge-badge">SURGE COMBO</span>}
                            </div>
                            <div className="font-display text-base mt-1">
                              <span style={{ color: p1.color }}>{p1.name}</span>
                              <span className="text-muted-foreground"> + </span>
                              <span style={{ color: p2.color }}>{p2.name}</span>
                            </div>
                            <div className="font-display text-base mt-1 text-foreground">{c.description}</div>
                            <div className="font-display text-sm italic text-muted-foreground mt-1">"{c.flavor}"</div>
                            {c.surgeCombo && (
                              <div className="font-display text-xs mt-1 neon-text-pink">
                                ⚡ Only activates once the Surge ability has been used.
                              </div>
                            )}
                          </div>
                          <div className="font-pixel text-xs shrink-0" style={{ color: active ? "var(--neon-green)" : "var(--jl-muted-foreground)" }}>
                            {active ? "ACTIVE" : has(c.parts[0]) || has(c.parts[1]) ? "1/2" : "LOCKED"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {bookTab === "abilities" && (
              <>
                <p className="font-display text-base text-muted-foreground mb-4">
                  Chips you’ve discovered across runs
                </p>
                <div className="grid gap-3">
                  {ABILITIES.map(a => {
                    const discovered = discoveredAbilities.includes(a.id);
                    return (
                      <div
                        key={a.id}
                        className="rounded-sm border-4 border-border p-3"
                        style={{
                          background: "var(--jl-secondary)",
                          opacity: discovered ? 1 : 0.65,
                        }}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex-1">
                            <div className="font-pixel text-sm flex flex-wrap items-center gap-2" style={{ color: discovered ? a.color : "var(--jl-muted-foreground)", textShadow: "2px 2px 0 black" }}>
                              {discovered ? a.name : "???"}
                              <span className={a.kind === "surge" ? "surge-badge" : "passive-badge"}>
                                {a.kind === "surge" ? "SURGE" : "PASSIVE"}
                              </span>
                              {a.rarity === "mythical" && discovered && (
                                <span className="surge-badge" style={{ background: "var(--neon-purple)", color: "white" }}>MYTHICAL</span>
                              )}

                            </div>
                            <div className="font-display text-base mt-1 text-foreground">
                              {discovered ? a.description : "???"}
                            </div>
                            <div className="font-display text-sm italic text-muted-foreground mt-1">
                              {discovered ? `"${a.quote}"` : "\"???\""}
                            </div>
                            {discovered && a.reference && <p className="font-display text-sm text-muted-foreground">{a.reference}</p>}
                            {discovered && a.kind === "surge" && <p className="font-display text-sm neon-text-pink">{surgeTiming(a.id)}</p>}
                          </div>
                          <div className="font-pixel text-xs shrink-0" style={{ color: discovered ? "var(--neon-green)" : "var(--jl-muted-foreground)" }}>
                            {discovered ? "FOUND" : "???"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </Overlay>
      )}

      {/* Shop Overlay */}
      {phase === "shop" && (
        <Overlay>
          <div className="pixel-panel animate-panel-in mx-auto w-full max-w-4xl rounded-md p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl neon-text-yellow">CHIP SHOP</h2>
              <div className="font-display text-lg">
                Credits: <span className="neon-text-yellow">{credits}</span>
              </div>
            </div>
            {forecast && <CampaignForecast encounter={forecast} />}
            {bossActive("chip_shop") ? (
              <p className="font-display text-lg">The trading post is closed · Keep your credits for the next shop</p>
            ) : shop.length === 0 ? (
              <p className="font-display text-lg text-muted-foreground">Shop empty · Refresh or continue</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-6 md:grid-cols-5">
                  {shop.map(id => {
                    const a = ABILITIES.find(x => x.id === id)!;
                    const selected = selectedShopChip === id;
                    return (
                      <button
                        key={id}
                        onClick={() => setSelectedShopChip(selected ? null : id)}
                        className="flex flex-col items-center gap-2"
                        aria-pressed={selected}
                        aria-label={`${a.name} · ${a.cost ?? 3} credits`}
                      >
                        <div
                          className={`chip chip-hover ${selected ? "chip-selected" : ""}`}
                          style={{ ["--chip-color"]: a.color } as CSSProperties}
                        >
                          <ChipFace id={a.id} name={a.name} />
                        </div>
                        <div className="font-pixel text-[10px] neon-text-yellow">
                          {a.cost ?? 3}¢{a.rarity === "mythical" ? " ★" : ""}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6 min-h-[140px] rounded-sm border-4 border-border bg-secondary p-4">
                  {selectedShopChip ? (() => {
                    const a = ABILITIES.find(x => x.id === selectedShopChip)!;
                    const ownedAlready = owned.includes(a.id);
                    const cost = a.cost ?? 3;
                    const canBuy = !ownedAlready && credits >= cost && !bossActive("chip_shop");
                    // Hint at combos this chip would unlock if bought
                    const wouldUnlock = COMBOS.filter(c =>
                      c.parts.includes(a.id) && !hasCombo(c) && has(c.parts[0] === a.id ? c.parts[1] : c.parts[0])
                    );
                    return (
                      <div className="animate-log-pop flex flex-col items-start gap-3 md:flex-row md:items-center">
                        <div className="w-24 shrink-0" aria-hidden="true">
                          <div className="chip" style={{ ["--chip-color"]: a.color } as CSSProperties}>
                            <ChipFace id={a.id} name={a.name} />
                          </div>
                        </div>
                        <div className="flex-1">
                          <div className="font-pixel text-base" style={{ color: a.color, textShadow: "2px 2px 0 black" }}>
                            {a.name}
                            <span className="ml-2 align-middle">
                              {a.kind === "surge" ? <span className="surge-badge">SURGE</span> : <span className="passive-badge">PASSIVE</span>}
                            </span>
                            {a.rarity === "mythical" && (
                              <span className="surge-badge ml-1" style={{ background: "var(--neon-purple)", color: "white" }}>MYTHICAL</span>
                            )}
                          </div>
                          <p className="mt-1 font-display text-lg leading-snug text-foreground">{a.description}</p>
                          <p className="mt-1 font-display text-base italic text-muted-foreground">"{a.quote}"</p>
                          {a.reference && <p className="mt-1 font-display text-sm text-muted-foreground">{a.reference}</p>}
                          {a.kind === "surge" && <p className="mt-1 font-display text-sm neon-text-pink">{surgeTiming(a.id)}</p>}
                          {wouldUnlock.length > 0 && (
                            <p className="mt-2 font-display text-base neon-text-pink">
                              ⚡ Unlocks combo: {wouldUnlock.map(c => c.name).join(", ")}
                            </p>
                          )}
                        </div>
                        <button
                          className="pixel-btn shrink-0 self-stretch px-5 py-3 text-sm"
                          style={{ background: canBuy ? "var(--neon-green)" : undefined, color: canBuy ? "black" : undefined }}
                          onClick={() => buyAbility(a.id)}
                          disabled={!canBuy}
                        >
                          {bossActive("chip_shop") ? "CHIP SHOP BOSS" : ownedAlready ? "OWNED" : credits < cost ? `NEED ${cost}¢` : `BUY · ${cost}¢`}
                        </button>

                      </div>
                    );
                  })() : (
                    <p className="font-display text-base text-muted-foreground">
                      Select a chip for details
                    </p>
                  )}
                </div>
              </>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {!bossActive("chip_shop") && <button className="pixel-btn px-4 py-3 text-sm" onClick={refreshShop} disabled={credits < refreshCost}>
                Refresh ({refreshCost}¢)
              </button>}
              <button
                className="pixel-btn px-4 py-3 text-sm"
                style={{ background: "var(--neon-green)", color: "black" }}
                onClick={nextRound}
              >
                Next Round →
              </button>
            </div>
          </div>
        </Overlay>
      )}

      {targetPicker && (
        <Overlay onClose={() => setTargetPicker(null)}>
          <div className="pixel-panel mx-auto w-full max-w-md rounded-md p-5">
            <h2 className="font-pixel text-base neon-text-green">{CHIP_BY_ID[targetPicker].name}</h2>
            <p className="mt-3 font-display text-lg">{CHIP_BY_ID[targetPicker].description}</p>
            <div className="my-4 grid grid-cols-5 gap-2">
              {Array.from({ length: targetPicker === "wild" ? reelCount : 10 }, (_, index) => (
                <button type="button" key={index} className="pixel-btn min-h-11 px-1 text-xs"
                  disabled={targetPicker === "wild" && index === disabledSlot}
                  onClick={() => chooseTarget(index)}
                >{targetPicker === "wild" ? `R${index + 1}` : index}</button>
              ))}
            </div>
            <button className="pixel-btn px-4 py-2 text-sm" onClick={() => setTargetPicker(null)}>Cancel</button>
          </div>
        </Overlay>
      )}

      {rhythmOpen && <Overlay onClose={() => finishRhythm(false)}><BeatChallenge onFinish={finishRhythm} /></Overlay>}

      {phase === "lap" && (
        <Overlay>
          <div className="pixel-panel mx-auto w-full max-w-md rounded-md p-5">
            <h2 className="font-pixel text-lg neon-text-red">LAP TWO?</h2>
            <p className="my-4 font-display text-lg">Take three more spins and win at least one for +6 credits, or bank your round reward now</p>
            <div className="flex flex-wrap gap-3">
              <button className="pixel-btn px-4 py-3" onClick={startLap}>TAKE LAP TWO</button>
              <button className="pixel-btn px-4 py-3" onClick={() => openShop(lapReward + rockAndStoneBonus(money))}>BANK REWARD</button>
            </div>
          </div>
        </Overlay>
      )}

      {showCampaignMenu && (
        <Overlay onClose={() => setShowCampaignMenu(false)}>
          <CampaignMenu onStart={resetRun} onClose={() => setShowCampaignMenu(false)} />
        </Overlay>
      )}

      {phase === "victory" && campaign && (
        <Overlay>
          <div className="pixel-panel animate-panel-in mx-auto w-full max-w-md p-5 text-center">
            <BossPortrait id={campaign} featured className="mx-auto mb-3" />
            <h2 className="font-pixel text-lg neon-text-yellow">CAMPAIGN CLEARED</h2>
            <p className="my-3 font-display text-xl">{CAMPAIGNS[campaign].name} · {fmt(money)} in the bank</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button className="pixel-btn p-3 text-xs" onClick={continueEndless}>Continue in Endless</button>
              <button className="pixel-btn p-3 text-xs" onClick={() => setShowCampaignMenu(true)}>Campaigns</button>
            </div>
          </div>
        </Overlay>
      )}

      {phase === "lost" && (
        <Overlay>
          <div className="pixel-panel animate-panel-in animate-shake mx-auto w-full max-w-md rounded-md p-6 text-center">
            <h2 className="text-2xl neon-text-red">{deadlineLoss ? "OUT OF SPINS" : "BANKRUPT"}</h2>
            <p className="font-display mt-2 text-lg">You made it to round {round.level}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button className="pixel-btn px-5 py-3" onClick={() => resetRun()}>{campaign ? "Retry Campaign" : "New Run"}</button>
              <button className="pixel-btn px-5 py-3" onClick={() => setShowCampaignMenu(true)}>Campaigns</button>
            </div>
          </div>
        </Overlay>
      )}

      {/* Boss-round intro banner */}
      {showBossBanner && (encounter || activeBosses.length > 0) && (
        <Overlay>
          <div className="pixel-panel animate-panel-in animate-shake mx-auto w-full max-w-lg rounded-md p-6 text-center" style={{ borderColor: "var(--neon-red)" }}>
            <div className="marquee-lights mx-auto h-2 w-40" />
            {campaign && finaleFight && <BossPortrait id={campaign} featured className="mx-auto mt-4" />}
            <h2 className="mt-3 font-pixel text-base leading-relaxed neon-text-red">
              {campaign && finaleFight ? CAMPAIGNS[campaign].boss : encounter?.name ?? `★ BOSS ROUND ${round.level} ★`}
            </h2>
            {encounter && <p className="mt-3 font-display text-lg">{encounter.rule}</p>}
            {encounter?.trial === "sacrifice" && sacrificeChoices.length > 0 && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {sacrificeChoices.map(id => <button key={id} className="pixel-btn p-2 text-[10px]" aria-pressed={disabledAbility === id}
                  onClick={() => setDisabledAbility(id)}>{CHIP_BY_ID[id].name}</button>)}
              </div>
            )}
            {encounter?.trial === "loadout" && owned.length <= 3 && (
              <p className="mt-2 font-display text-base text-muted-foreground">
                {owned.length ? `In your hand · ${owned.map(id => CHIP_BY_ID[id].name).join(" · ")}` : "Play the final hand with the reels alone"}
              </p>
            )}
            {encounter?.trial === "loadout" && owned.length > 3 && (
              <>
                <p className="my-2 font-display text-lg">{loadout.length} / {picksRequired} selected</p>
                <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto px-1 py-2">
                  {owned.map(id => <button key={id} className="pixel-btn p-2 text-[10px]" aria-pressed={loadout.includes(id)}
                    disabled={loadout.length === picksRequired && !loadout.includes(id)}
                    onClick={() => setLoadout(picks => picks.includes(id) ? picks.filter(chip => chip !== id) : [...picks, id])}
                  >{CHIP_BY_ID[id].name}</button>)}
                </div>
              </>
            )}
            <div className="mt-4 flex flex-col gap-3">
              {!encounter && activeBosses.map(bid => {
                const b = bossById(bid);
                return (
                  <div key={bid} className="rounded-sm border-4 border-border p-3 text-left" style={{ background: "var(--jl-secondary)" }}>
                    <div className="font-pixel text-base" style={{ color: b.color, textShadow: "2px 2px 0 black" }}>{b.name}</div>
                    <div className="font-display text-sm mt-1 text-foreground">{b.description}</div>
                    {bid === "defunct" && disabledAbility && (
                      <div className="font-display text-sm mt-1 neon-text-purple">
                        Disabled this round: {ABILITIES.find(a => a.id === disabledAbility)?.name}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {!encounter && activeBosses.length > 1 && (
              <p className="font-display mt-3 text-sm neon-text-pink">
                Round {round.level} ≥ 20 — stacked bosses!
              </p>
            )}
            <button
              className="pixel-btn mt-5 px-5 py-3"
              style={{ background: "var(--neon-red)", color: "white" }}
              disabled={!readyForBoss}
              onClick={() => {
                if (encounter?.trial === "loadout" && !loadout.includes("winnerstayson")) setAddedSlots(0);
                setShowBossBanner(false);
              }}
            >
              FACE THE HOUSE
            </button>
            <div className="marquee-lights mx-auto mt-3 h-2 w-40" />
          </div>
        </Overlay>
      )}



      {/* Basics In Behavior — math challenge */}
      {mathChallenge && (
        <Overlay>
          <div className="pixel-panel animate-panel-in mx-auto w-full max-w-md rounded-md p-6">
            <div className="mb-3 flex items-center gap-2">
              <Zap size={18} className="text-[var(--neon-green)]" />
              <h2 className="text-lg neon-text-green">BASICS IN BEHAVIOR</h2>
              <span className="surge-badge ml-auto">SURGE</span>
            </div>
            <p className="font-display text-base text-muted-foreground mb-2">
              Solve to triple earnings and cut losses to a third
              {mathAttemptsLeft > 1 && (
                <span className="ml-2 neon-text-pink">DISCIPLINED: {mathAttemptsLeft} attempts</span>
              )}
            </p>
            <div className="rounded-sm border-4 border-border bg-secondary p-4 font-pixel text-base text-foreground">
              {mathChallenge.q}
            </div>
            <div className="mt-4 flex items-center gap-2">
              <input
                autoFocus
                type="number"
                value={mathInput}
                onChange={(e) => setMathInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") submitMath(); }}
                placeholder="Your answer"
                className="flex-1 border-4 border-border bg-input px-2 py-2 text-center font-pixel text-sm text-foreground"
              />
              <button
                className="pixel-btn px-4 py-2 text-sm"
                style={{ background: "var(--neon-green)", color: "black" }}
                onClick={submitMath}
              >
                SOLVE
              </button>
            </div>
            {mathFeedback && <p className="mt-2 font-display text-base neon-text-red">{mathFeedback}</p>}
            <div className="mt-4 flex justify-end">
              <button
                className="pixel-btn px-3 py-2 text-xs"
                onClick={() => { setMathChallenge(null); setMathInput(""); setMathFeedback(null); setMathAttemptsLeft(1); }}
              >
                Cancel
              </button>
            </div>
          </div>
        </Overlay>
      )}

      {/* OVERWRITE — the owned chip itself is the trigger (rendered as the button image). */}


      {/* Overwrite chooser modal */}
      {showOverwrite && (
        <Overlay onClose={() => setShowOverwrite(false)}>
          <div className="pixel-panel animate-panel-in mx-auto w-full max-w-lg rounded-md p-6" style={{ borderColor: "var(--neon-purple)" }}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl neon-text-purple">OVERWRITE</h2>
              <button className="pixel-btn p-2" onClick={() => setShowOverwrite(false)} aria-label="Close"><X size={14} /></button>
            </div>
            <p className="font-display text-base text-muted-foreground mb-4">"My game, my rules" — choose one change</p>

            <div className="space-y-3">
              <div className="rounded-sm border-4 border-border bg-secondary p-3">
                <div className="font-pixel text-sm neon-text-green mb-2">MONEY ±5%</div>
                <div className="flex gap-2">
                  <button className="pixel-btn flex-1 px-2 py-2 text-xs" style={{ background: "var(--neon-green)", color: "black" }} onClick={() => overwriteMoney(5)}>+5% ({fmt(Math.floor(money*0.05))})</button>
                  <button className="pixel-btn flex-1 px-2 py-2 text-xs" style={{ background: "var(--neon-red)", color: "white" }} onClick={() => overwriteMoney(-5)}>-5% (-{fmt(Math.floor(money*0.05))})</button>
                </div>
              </div>

              <div className="rounded-sm border-4 border-border bg-secondary p-3">
                <div className="font-pixel text-sm neon-text-purple mb-2">DISABLE A SLOT (next spin)</div>
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: reelCount }, (_, i) => (
                    <button key={i} className="pixel-btn px-3 py-2 text-xs" onClick={() => overwriteDisableSlot(i)}>R{i + 1}</button>
                  ))}
                </div>
              </div>

              <div className="rounded-sm border-4 border-border bg-secondary p-3">
                <div className="font-pixel text-sm neon-text-pink mb-2">GOAL ±20%</div>
                <div className="flex gap-2">
                  <button className="pixel-btn flex-1 px-2 py-2 text-xs" style={{ background: "var(--neon-green)", color: "black" }} onClick={() => overwriteGoal(-20)}>-20% ({fmt(Math.floor(round.goal*0.8))})</button>
                  <button className="pixel-btn flex-1 px-2 py-2 text-xs" style={{ background: "var(--neon-red)", color: "white" }} onClick={() => overwriteGoal(20)}>+20% ({fmt(Math.floor(round.goal*1.2))})</button>
                </div>
              </div>
            </div>
          </div>
        </Overlay>
      )}

      {/* Inking Mistake — pick a dye */}
      {showInkingDyes && (
        <Overlay onClose={() => setShowInkingDyes(false)}>
          <div className="pixel-panel animate-panel-in mx-auto w-full max-w-xl rounded-md p-6" style={{ borderColor: "#a855f7", background: "#000" }}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl" style={{ color: "#e879f9", textShadow: "0 0 8px #a855f7" }}>INKING MISTAKE</h2>
              <button className="pixel-btn p-2" aria-label="Close" onClick={() => setShowInkingDyes(false)}><X size={14} /></button>
            </div>
            <p className="font-display text-base text-muted-foreground mb-4">
              Pick a dye to borrow a random chip for this round
            </p>
            <div className="flex flex-wrap items-end justify-center gap-4 py-4">
              {[
                { name: "Green",  color: "#22c55e", frame: "dye-green" as const },
                { name: "Cyan",   color: "#22d3ee", frame: "dye-cyan" as const },
                { name: "Blue",   color: "#3b82f6", frame: "dye-blue" as const },
                { name: "Purple", color: "#a855f7", frame: "dye-purple" as const },
                { name: "Pink",   color: "#ec4899", frame: "dye-pink" as const },
                { name: "Red",    color: "#ef4444", frame: "dye-red" as const },
                { name: "Gold",   color: "#f59e0b", frame: "dye-gold" as const },
              ].map(d => (
                <button
                  key={d.name}
                  onClick={() => pickDye(d.color)}
                  title={d.name}
                  className="group flex flex-col items-center gap-1 transition-transform hover:-translate-y-1"
                  style={{ background: "transparent", border: "none", cursor: "pointer" }}
                >
                  <CabinetSprite frame={d.frame} className="dye-art" />
                  <span className="font-pixel text-[10px]" style={{ color: d.color }}>{d.name.toUpperCase()}</span>
                </button>
              ))}
            </div>
          </div>
        </Overlay>
      )}



      {/* Quantum Immortality — pick a timeline */}
      {quantumSims && (
        <QuantumPickerOverlay
          sims={quantumSims}
          isPositive={isPositiveOutcome}
          onPick={quantumPick}
        />
      )}

      {debugOpen && (
        <div className="debug-panel fixed bottom-4 right-4 z-[100] max-h-[calc(100dvh-2rem)] w-[min(310px,calc(100%-2rem))] overflow-y-auto border-4 border-[var(--neon-green)] bg-black/95 p-3 font-pixel text-xs text-[var(--neon-green)]">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm">DEBUG MENU</span>
            <button className="text-[var(--neon-pink)]" aria-label="Close debug menu" onClick={() => setDebugOpen(false)}>X</button>
          </div>
          <div className="mb-1 text-[10px] text-muted-foreground">↑x10 open · ↓x10 close</div>
          <div className="mb-1 text-[10px]">money: {money} · credits: {credits} · lvl: {round.level}</div>
          <label className="mt-2 block text-[10px]">SET MONEY</label>
          <input className="w-full border border-[var(--neon-green)] bg-black px-2 py-1 text-white" value={debugMoney} onChange={e => setDebugMoney(e.target.value)} placeholder="e.g. 10000" />
          <label className="mt-2 block text-[10px]">SET CREDITS</label>
          <input className="w-full border border-[var(--neon-green)] bg-black px-2 py-1 text-white" value={debugCredits} onChange={e => setDebugCredits(e.target.value)} placeholder="e.g. 99" />
          <label className="mt-2 block text-[10px]">SET ROUND/LEVEL</label>
          <input className="w-full border border-[var(--neon-green)] bg-black px-2 py-1 text-white" value={debugLevel} onChange={e => setDebugLevel(e.target.value)} placeholder="e.g. 5" />
          <button className="pixel-btn mt-3 w-full px-2 py-2 text-xs" style={{ background: "var(--neon-green)", color: "black" }} onClick={applyDebug}>APPLY</button>
          <fieldset className="mt-4 border-t-2 border-[var(--neon-green)] pt-2">
            <legend className="pr-2 text-[10px]">CHIP GRANT</legend>
            <label className="sr-only" htmlFor="debug-chip">Chip to grant</label>
            <select id="debug-chip" className="mb-2 w-full border border-[var(--neon-green)] bg-black px-2 py-2 font-display text-base text-white"
              value={debugChip} onChange={event => setDebugChip(event.target.value as AbilityId | "")}
            >
              <option value="">Choose a chip</option>
              {["Regular", "Mythical"].map(group => (
                <optgroup key={group} label={group}>
                  {ABILITIES.filter(chip => Boolean(chip.rarity) === (group === "Mythical")).map(chip => (
                    <option key={chip.id} value={chip.id} disabled={owned.includes(chip.id)}>
                      {chip.name}{owned.includes(chip.id) ? " · Owned" : ""}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <button className="pixel-btn px-2 py-2 text-[9px]" type="button"
                disabled={!debugChip || owned.includes(debugChip) || phase !== "play" || spinning}
                onClick={() => { if (debugChip) grantDebugChip(debugChip); }}
              >Grant chip</button>
              <button className="pixel-btn px-2 py-2 text-[9px]" type="button"
                disabled={owned.length === ABILITIES.length || phase !== "play" || spinning}
                onClick={grantRandomDebugChip}
              >Grant random</button>
            </div>
          </fieldset>
          <button
            className="pixel-btn mt-2 w-full px-2 py-2 text-xs"
            style={{ background: "var(--neon-yellow)", color: "black" }}
            disabled={phase !== "play" || spinning}
            onClick={() => { rollShop(); setShopEntryCredits(credits); setPhase("shop"); }}
          >END ROUND → SHOP</button>
        </div>
      )}
    </div>
  );
}


function Stat({ label, value, klass, bumpKey }: { label: string; value: string; klass: string; bumpKey?: number }) {
  return (
    <div>
      <div className="font-display text-sm text-muted-foreground">{label}</div>
      <div key={bumpKey ?? 0} className={`font-pixel text-base md:text-lg ${klass} ${bumpKey ? "animate-coin-pop" : ""}`}>{value}</div>
    </div>
  );
}

function Overlay({ children, onClose }: { children: React.ReactNode; onClose?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog ref={dialog} aria-label="Jackpot Levers panel" className="arcade-dialog animate-overlay-in" onCancel={event => {
      event.preventDefault();
      onClose?.();
    }}>
      {children}
    </dialog>
  );
}

function TimelineReels({ final, delay, onDone }: { final: number[]; delay: number; onDone: () => void }) {
  const [display, setDisplay] = useState<number[]>(() => final.map(() => Math.floor(Math.random() * 10)));
  const [status, setStatus] = useState<("spinning"|"stopping"|"stopped")[]>(() => final.map(() => "spinning"));
  const doneRef = useRef(false);

  useEffect(() => {
    let ticks = 0;
    const n = final.length;
    const maxTicks = 10 + n * 3;
    const stops = Array.from({ length: n }, (_, i) => maxTicks - (n - 1 - i) * 3);
    let iv: ReturnType<typeof setInterval> | null = null;
    const start = setTimeout(() => {
      iv = setInterval(() => {
        ticks++;
        setDisplay(cur => cur.map((c, i) => (ticks >= stops[i] ? final[i] : Math.floor(Math.random() * 10))));
        setStatus(cur => cur.map((s, i) => {
          if (ticks >= stops[i]) return "stopped";
          if (ticks >= stops[i] - 2) return "stopping";
          return "spinning";
        }) as ("spinning"|"stopping"|"stopped")[]);
        if (ticks >= maxTicks) {
          if (iv) clearInterval(iv);
          setDisplay(final);
          if (!doneRef.current) { doneRef.current = true; onDone(); }
        }
      }, 70);
    }, delay);
    return () => { clearTimeout(start); if (iv) clearInterval(iv); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${final.length}, minmax(0, 1fr))` }}>
      {display.map((d, i) => (
        <div
          key={i}
          className="slot-cell h-14 overflow-hidden"
        >
          <ReelFace digit={d} motion={status[i]} />
        </div>
      ))}
    </div>
  );
}

function QuantumPickerOverlay({
  sims,
  isPositive,
  onPick,
}: {
  sims: number[][];
  isPositive: (sim: number[]) => boolean;
  onPick: (idx: number) => void;
}) {
  const [done, setDone] = useState<boolean[]>(() => sims.map(() => false));
  const ready = done.every(Boolean);
  const allPositive = sims.every(isPositive);

  return (
    <Overlay>
      <div className="pixel-panel animate-panel-in mx-auto w-full max-w-2xl rounded-md p-6" style={{ borderColor: "var(--neon-cyan)" }}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl neon-text-cyan">QUANTUM IMMORTALITY</h2>
          <span className="font-display text-xs text-muted-foreground">"I exist everywhere, all at once"</span>
        </div>
        <p className="font-display text-base text-muted-foreground mb-4">
          {ready ? "Three timelines diverged. Pick the one you live in." : "Simulating timelines..."}
          {ready && allPositive && (
            <span className="ml-2 neon-text-cyan">ALL POSITIVE → 4x MULT!</span>
          )}
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {sims.map((sim, idx) => {
            const positive = isPositive(sim);
            const finished = done[idx];
            return (
              <button
                key={idx}
                onClick={() => ready && onPick(idx)}
                disabled={!ready}
                className={`rounded-sm border-4 p-3 text-left transition-transform ${ready ? "hover:scale-105 cursor-pointer" : "cursor-wait opacity-90"}`}
                style={{
                  borderColor: finished ? (positive ? "var(--neon-green)" : "var(--neon-red)") : "var(--neon-cyan)",
                  background: "var(--jl-secondary)",
                }}
              >
                <div
                  className="font-pixel text-xs mb-2"
                  style={{ color: finished ? (positive ? "var(--neon-green)" : "var(--neon-red)") : "var(--neon-cyan)" }}
                >
                  TIMELINE {idx + 1} — {finished ? (positive ? "WIN" : "LOSS") : "SIMULATING…"}
                </div>
                <TimelineReels
                  final={sim}
                  delay={idx * 250}
                  onDone={() => setDone(cur => { if (cur[idx]) return cur; const next = cur.slice(); next[idx] = true; return next; })}
                />
              </button>
            );
          })}
        </div>
      </div>
    </Overlay>
  );
}
