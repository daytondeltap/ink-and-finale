import { expect, test } from "bun:test";
import { freshArcadeChips, targetOutcome, wagerBand } from "../src/lib/arcade-chips";

test("orbital strike converts two marked reels into a jackpot", () => {
  expect(targetOutcome([2, 2, 5, 7], 3, null, 2)).toEqual({
    digits: [2, 2, 2, 7],
    factor: 1,
    strike: "hit",
  });
});

test("orbital strike fizzles with one mark and ignores a disabled reel", () => {
  expect(targetOutcome([2, 2, 5], 1, null, 2)).toEqual({
    digits: [2, 2, 5],
    factor: 1,
    strike: "fizzle",
  });
});

test("orbital backfire takes priority over a natural jackpot or wild", () => {
  expect(targetOutcome([7, 7, 7], null, 1, 2)).toEqual({
    digits: [7, 7, 7],
    factor: 1,
    strike: "backfire",
  });
});

test("a wild only halves a jackpot it completes", () => {
  expect(targetOutcome([7, 7, 3], null, 2, null)).toEqual({
    digits: [7, 7, 7],
    factor: 0.5,
    strike: null,
  });
  expect(targetOutcome([7, 7, 7], null, 2, null).factor).toBe(1);
  expect(targetOutcome([7, 6, 3], null, 2, null).digits).toEqual([7, 6, 3]);
});

test("wager bands meet at 10% and 25% without overlapping", () => {
  expect([99, 100, 249, 250].map(wager => wagerBand(wager, 1000))).toEqual([1, 2, 2, 4]);
});

test("a new run has independent cooldown and progress state", () => {
  const previous = freshArcadeChips();
  previous.readyAt.orbital = 4;
  previous.bones = 5;
  previous.lapUsed = true;
  const fresh = freshArcadeChips();
  expect(fresh.readyAt.orbital).toBe(1);
  expect(fresh.bones).toBe(0);
  expect(fresh.lapUsed).toBe(false);
});
