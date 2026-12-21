/**
 * The full cost of importing a car, line by line: price, auction fee, transport, insurance, service
 * fee, and customs plus broker. Every fee comes from the admin `finance.importCosts` setting and
 * the customs line from `lib/customs.ts`; a figure that is not set stays `null` (shown as "to be
 * confirmed") rather than counting as zero, and the total says whether it covers every line.
 */
import type { CustomsResult } from '@/lib/customs';

export type VehicleType = 'sedan' | 'suv' | 'pickup' | 'hatchback' | 'minivan';

export interface ImportCostSettings {
  auctionFeeTiers: { upToUsd: number | null; feeUsd: number }[];
  transportUsd: Record<VehicleType, number | null>;
  insurancePercent: number | null;
  serviceFeeUsd: number | null;
  brokerFeeUsd: number | null;
  paymentSteps: { hy: string; en: string; ru: string }[];
}

export type CostLineKey =
  'car' | 'auctionFee' | 'transport' | 'insurance' | 'serviceFee' | 'customsBroker';

export interface CostLine {
  key: CostLineKey;
  /** `null` = not known yet. */
  usd: number | null;
}

export interface ImportCosts {
  lines: CostLine[];
  /** Sum of the lines that are known. */
  knownTotalUsd: number;
  /** Every line is known, so `knownTotalUsd` is the whole cost. */
  complete: boolean;
}

/** First tier whose limit covers the price; no tiers, or a price above every limit, is unknown. */
export function auctionFeeUsd(
  priceUsd: number,
  tiers: ImportCostSettings['auctionFeeTiers'],
): number | null {
  const ordered = [...tiers].sort((a, b) => (a.upToUsd ?? Infinity) - (b.upToUsd ?? Infinity));
  const tier = ordered.find((entry) => entry.upToUsd === null || priceUsd <= entry.upToUsd);
  return tier ? tier.feeUsd : null;
}

export function computeImportCosts(args: {
  carValueUsd: number;
  vehicleType: VehicleType | '';
  /** What the visitor typed for transport; blank falls back to the price list. */
  transportOverrideUsd: number | null;
  settings: ImportCostSettings;
  customs: CustomsResult;
}): ImportCosts {
  const { carValueUsd, vehicleType, transportOverrideUsd, settings, customs } = args;

  const transport =
    transportOverrideUsd ?? (vehicleType ? settings.transportUsd[vehicleType] : null);

  let customsAndBroker: number | null = null;
  if (customs.status === 'ok' && settings.brokerFeeUsd !== null) {
    customsAndBroker = Math.round(
      customs.breakdown.totalAmd / customs.breakdown.usdToAmd + settings.brokerFeeUsd,
    );
  }

  const lines: CostLine[] = [
    { key: 'car', usd: carValueUsd },
    { key: 'auctionFee', usd: auctionFeeUsd(carValueUsd, settings.auctionFeeTiers) },
    { key: 'transport', usd: transport },
    {
      key: 'insurance',
      usd:
        settings.insurancePercent === null
          ? null
          : Math.round((carValueUsd * settings.insurancePercent) / 100),
    },
    { key: 'serviceFee', usd: settings.serviceFeeUsd },
    { key: 'customsBroker', usd: customsAndBroker },
  ];

  return {
    lines,
    knownTotalUsd: lines.reduce((sum, line) => sum + (line.usd ?? 0), 0),
    complete: lines.every((line) => line.usd !== null),
  };
}
