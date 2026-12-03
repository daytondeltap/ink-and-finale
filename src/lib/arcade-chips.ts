export const LONG_SURGES = ["wild", "encore", "orbital"] as const;
export type LongSurge = (typeof LONG_SURGES)[number];
export type TargetSurge = "wild" | "orbital";

export function isLongSurge(id: string): id is LongSurge {
  return id === "wild" || id === "encore" || id === "orbital";
}

export function freshArcadeChips() {
  return {
    readyAt: { wild: 1, encore: 1, orbital: 1 },
    wildReel: null as number | null,
    orbitalDigit: null as number | null,
    encore: false,
    rhythm: false,
    berries: 0,
    bones: 0,
    winPair: false,
    styleBands: 0,
    stylePaid: false,
    honkUsed: false,
    lapUsed: false,
    overtime: null as { remaining: number; won: boolean; reward: number } | null,
  };
}

export function wagerBand(wager: number, balance: number) {
  const share = wager / balance;
  return share < 0.1 ? 1 : share < 0.25 ? 2 : 4;
}

export function targetOutcome(
  digits: number[],
  disabledSlot: number | null,
  wildReel: number | null,
  orbitalDigit: number | null,
) {
  const active = digits.filter((_, index) => index !== disabledSlot);
  const markCount = orbitalDigit === null ? 0 : active.filter(digit => digit === orbitalDigit).length;
  if (orbitalDigit !== null && markCount >= 2) {
    return {
      digits: digits.map((digit, index) => index === disabledSlot ? digit : orbitalDigit),
      factor: 1,
      strike: "hit" as const,
    };
  }
  if (orbitalDigit !== null && markCount === 0) {
    return { digits, factor: 1, strike: "backfire" as const };
  }
  const strike = orbitalDigit === null ? null : "fizzle" as const;
  if (wildReel !== null && wildReel !== disabledSlot && wildReel < digits.length) {
    const other = digits.filter((_, index) => index !== wildReel && index !== disabledSlot);
    if (other.length > 0 && other.every(digit => digit === other[0]) && digits[wildReel] !== other[0]) {
      return {
        digits: digits.map((digit, index) => index === wildReel ? other[0] : digit),
        factor: 0.5,
        strike,
      };
    }
  }
  return { digits, factor: 1, strike };
}
