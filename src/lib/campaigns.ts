import { wagerBand } from "./arcade-chips";

export type HouseRule = "devils_gambit" | "last_reel" | "chip_shop"
  | "deathly_addiction" | "defunct" | "high_roller" | "greedy_house";

type Trial = "sacrifice" | "no_mythical" | "loadout" | "fresh_wagers" | "rank";

export interface Encounter {
  round: number;
  name: string;
  rule: string;
  houseRules: readonly HouseRule[];
  trial?: Trial;
}

const contract: readonly Encounter[] = [
  { round: 5, name: "The Contract", rule: "The cash goal is 25% higher", houseRules: ["greedy_house"] },
  { round: 10, name: "Double Down", rule: "Losing spins cost 25% more", houseRules: ["high_roller"] },
  { round: 15, name: "Last Call", rule: "Reach the goal in 10 spins", houseRules: ["last_reel"] },
  { round: 20, name: "The Devil Collects", rule: "A 25% higher goal and only 10 spins to reach it", houseRules: ["greedy_house", "last_reel"] },
];

const cabin: readonly Encounter[] = [
  { round: 5, name: "Closed Trading Post", rule: "Keep your credits for later · The shop closes after this fight", houseRules: ["chip_shop"] },
  { round: 10, name: "The Sacrifice", rule: "Choose one chip to bench from up to two offered for this fight", houseRules: [], trial: "sacrifice" },
  { round: 15, name: "No Rare Cards", rule: "Mythical chips sit out for this fight", houseRules: [], trial: "no_mythical" },
  { round: 20, name: "The Final Hand", rule: "Pick up to three of your chips to bring into this fight", houseRules: [], trial: "loadout" },
];

const rank: readonly Encounter[] = [
  { round: 5, name: "Fresh Moves", rule: "Repeat the previous wager band and any payout from the spin is 25% smaller", houseRules: [], trial: "fresh_wagers" },
  { round: 10, name: "Style Check", rule: "Reach the goal in 10 spins", houseRules: ["last_reel"] },
  { round: 15, name: "Keep Moving", rule: "Every miss lowers jackpot odds by 5 percentage points this round", houseRules: ["devils_gambit"] },
  { round: 20, name: "P-Rank Trial", rule: "Reach the goal and win in two different wager bands within 10 spins", houseRules: ["last_reel"], trial: "rank" },
];

export const CAMPAIGNS = {
  devil: { name: "The Devil’s Due", inspiration: "Cuphead", boss: "The Devil", color: "#f39581", encounters: contract },
  leshy: { name: "The Cabin Table", inspiration: "Inscryption", boss: "Leshy", color: "#d1b87e", encounters: cabin },
  gabriel: { name: "P-Rank or Perish", inspiration: "ULTRAKILL", boss: "Gabriel", color: "#a5d3cf", encounters: rank },
} as const;

export type CampaignId = keyof typeof CAMPAIGNS;
export const CAMPAIGN_IDS = Object.keys(CAMPAIGNS) as CampaignId[];
export const FINAL_ROUND = 20;
export const CAMPAIGN_JACKPOT_RATE = 0.27;
export const CAMPAIGN_LOSS_RATE = 0.5;

export function getEncounter(id: CampaignId | null, round: number) {
  return id ? CAMPAIGNS[id].encounters.find(encounter => encounter.round === round) : undefined;
}

export function nextEncounter(id: CampaignId, round: number) {
  return CAMPAIGNS[id].encounters.find(encounter => encounter.round > round);
}

export function campaignMultiplier(round: number) {
  return round <= 4 ? 2 : round <= 9 ? 3 : round <= 14 ? 4 : 5;
}

export const INITIAL_STYLE = { lastBand: 0, winningBands: 0, beforeBand: 0, beforeWins: 0 };
export type CampaignStyle = typeof INITIAL_STYLE;
export const WAGER_BANDS = ["Low <10%", "Mid 10–<25%", "High ≥25%"] as const;

export function campaignSpin(style: CampaignStyle, wager: number, balance: number, won: boolean, replay: boolean) {
  const previousBand = replay ? style.beforeBand : style.lastBand;
  const previousWins = replay ? style.beforeWins : style.winningBands;
  const band = wagerBand(wager, balance);
  return {
    repeated: band === previousBand,
    style: {
      lastBand: band,
      winningBands: won ? previousWins | band : previousWins,
      beforeBand: previousBand,
      beforeWins: previousWins,
    },
  };
}

export function metCampaignGoal(balance: number, goal: number, trial: Trial | undefined, winningBands: number) {
  return balance >= goal && (trial !== "rank" || (winningBands & (winningBands - 1)) !== 0);
}
