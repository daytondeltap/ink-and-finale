import { expect, test } from "bun:test";
import {
  CAMPAIGN_IDS,
  FINAL_ROUND,
  INITIAL_STYLE,
  campaignMultiplier,
  campaignSpin,
  getEncounter,
  metCampaignGoal,
  nextEncounter,
} from "../src/lib/campaigns";

test("each campaign has four announced boss rounds and a finale", () => {
  for (const id of CAMPAIGN_IDS) {
    expect([1, 5, 10, 15, FINAL_ROUND].map(round => getEncounter(id, round)?.round))
      .toEqual([undefined, 5, 10, 15, 20]);
    expect(nextEncounter(id, 4)?.round).toBe(5);
    expect(nextEncounter(id, 19)?.round).toBe(FINAL_ROUND);
    expect(nextEncounter(id, 20)).toBeUndefined();
  }
  expect(getEncounter(null, 5)).toBeUndefined();
});

test("campaign goals use a fixed, gradual cash multiplier", () => {
  expect([1, 5, 10, 15, FINAL_ROUND].map(campaignMultiplier)).toEqual([2, 3, 4, 5, 5]);
});

test("Gabriel requires cash and winning spins in two distinct bands", () => {
  const first = campaignSpin(INITIAL_STYLE, 100, 1000, true, false);
  const repeat = campaignSpin(first.style, 200, 1000, true, false);
  const miss = campaignSpin(repeat.style, 300, 1000, false, false);
  const second = campaignSpin(miss.style, 300, 1000, true, false);
  expect(repeat.repeated).toBe(true);
  expect(metCampaignGoal(2000, 2000, "rank", miss.style.winningBands)).toBe(false);
  expect(metCampaignGoal(1999, 2000, "rank", second.style.winningBands)).toBe(false);
  expect(metCampaignGoal(2000, 2000, "rank", second.style.winningBands)).toBe(true);
});

test("a Bite replaces the previous band instead of counting twice", () => {
  const first = campaignSpin(INITIAL_STYLE, 100, 1000, true, false);
  const second = campaignSpin(first.style, 300, 1000, true, false);
  const bitten = campaignSpin(second.style, 300, 1000, false, true);
  expect(bitten.repeated).toBe(false);
  expect(bitten.style.winningBands).toBe(first.style.winningBands);
});
