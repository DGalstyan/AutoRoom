import { describe, expect, it } from 'vitest';
import { computeCustoms, type CustomsRates } from '@/lib/customs';
import { auctionFeeUsd, computeImportCosts, type ImportCostSettings } from '@/lib/importCosts';

// Round, obviously-test numbers — the real prices live in admin, never in code.
const SETTINGS: ImportCostSettings = {
  auctionFeeTiers: [
    { upToUsd: 5_000, feeUsd: 400 },
    { upToUsd: null, feeUsd: 900 },
    { upToUsd: 1_000, feeUsd: 100 },
  ],
  transportUsd: { sedan: 1_000, suv: 1_500, pickup: null, hatchback: 900, minivan: 1_800 },
  insurancePercent: 2,
  serviceFeeUsd: 300,
  brokerFeeUsd: 50,
  paymentSteps: [],
};
const RATES: CustomsRates = {
  usdToAmd: 400,
  rateSource: null,
  rateDate: null,
  dutyPercent: 10,
  vatPercent: 20,
  exciseAmdPerCm3: { under3: 0, between3And5: 100, between5And10: 200, over10: 300 },
  evExempt: false,
};
const customsFor = (transportUsd: number | null) =>
  computeCustoms(
    {
      carValueUsd: 10_000,
      transportUsd,
      powertrain: 'BENZIN',
      age: 'between3And5',
      productionYear: 2022,
      engineVolumeCm3: 2000,
    },
    RATES,
  );

describe('auctionFeeUsd', () => {
  it('uses the first tier that covers the price, whatever order they were entered in', () => {
    expect(auctionFeeUsd(900, SETTINGS.auctionFeeTiers)).toBe(100);
    expect(auctionFeeUsd(5_000, SETTINGS.auctionFeeTiers)).toBe(400);
    expect(auctionFeeUsd(5_001, SETTINGS.auctionFeeTiers)).toBe(900);
  });
  it('is unknown with no tiers, or a price above every limit', () => {
    expect(auctionFeeUsd(900, [])).toBeNull();
    expect(auctionFeeUsd(2_000, [{ upToUsd: 1_000, feeUsd: 100 }])).toBeNull();
  });
});

describe('computeImportCosts', () => {
  it('adds every line when everything is set', () => {
    const result = computeImportCosts({
      carValueUsd: 10_000,
      vehicleType: 'sedan',
      transportOverrideUsd: null,
      settings: SETTINGS,
      customs: customsFor(1_000),
    });
    // customs: value 4,400,000 AMD, duty 440,000, excise 200,000, VAT 1,008,000 = 1,648,000 AMD = $4,120
    expect(Object.fromEntries(result.lines.map((l) => [l.key, l.usd]))).toEqual({
      car: 10_000,
      auctionFee: 900,
      transport: 1_000,
      insurance: 200,
      serviceFee: 300,
      customsBroker: 4_170,
    });
    expect(result.knownTotalUsd).toBe(16_570);
    expect(result.complete).toBe(true);
  });

  it('prefers the transport the visitor typed over the price list', () => {
    const result = computeImportCosts({
      carValueUsd: 10_000,
      vehicleType: 'sedan',
      transportOverrideUsd: 2_500,
      settings: SETTINGS,
      customs: customsFor(2_500),
    });
    expect(result.lines.find((l) => l.key === 'transport')?.usd).toBe(2_500);
  });

  it('leaves a missing figure unknown instead of counting it as zero', () => {
    const result = computeImportCosts({
      carValueUsd: 10_000,
      vehicleType: 'pickup',
      transportOverrideUsd: null,
      settings: { ...SETTINGS, serviceFeeUsd: null },
      customs: customsFor(null),
    });
    expect(result.lines.find((l) => l.key === 'transport')?.usd).toBeNull();
    expect(result.lines.find((l) => l.key === 'serviceFee')?.usd).toBeNull();
    expect(result.complete).toBe(false);
    expect(result.knownTotalUsd).toBe(10_000 + 900 + 200 + 3_850);
  });

  it('keeps the customs line unknown while the customs rates are blank', () => {
    const none = computeCustoms(
      {
        carValueUsd: 10_000,
        transportUsd: 1_000,
        powertrain: 'BENZIN',
        age: 'between3And5',
        productionYear: 2022,
        engineVolumeCm3: 2000,
      },
      { ...RATES, usdToAmd: null, dutyPercent: null, vatPercent: null },
    );
    const result = computeImportCosts({
      carValueUsd: 10_000,
      vehicleType: 'sedan',
      transportOverrideUsd: null,
      settings: SETTINGS,
      customs: none,
    });
    expect(result.lines.find((l) => l.key === 'customsBroker')?.usd).toBeNull();
    expect(result.complete).toBe(false);
  });
});
