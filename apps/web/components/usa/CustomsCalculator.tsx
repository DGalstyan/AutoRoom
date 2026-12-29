'use client';

import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useLeadWidgets } from '@/components/shared/LeadWidgetProvider';
import { useLocale, useMessages } from '@/components/shared/LocaleProvider';
import { TotalBar } from '@/components/ui/TotalBar';
import { Field as UiField, type FieldControlProps } from '@/components/ui/Field';
import { interpolate } from '@/lib/messages';
import { formatAmd } from '@/lib/loan';
import { formatUsd } from '@/lib/types/car';
import {
  LIMITS,
  ageBandForYear,
  computeCustoms,
  validateCustomsInput,
  type CustomsErrorKey,
  type CustomsField,
  type CustomsInput,
  type CustomsRates,
  type CustomsResult,
} from '@/lib/customs';

import type { Age, Powertrain } from '@/lib/customs';
import { computeImportCosts, type ImportCostSettings, type VehicleType } from '@/lib/importCosts';
type Auction = 'manheim' | 'iaai' | 'copart';

const POWERTRAINS: Powertrain[] = ['BENZIN', 'HYBRID', 'EV'];
const AGES: Age[] = ['under3', 'between3And5', 'between5And10', 'over10'];
const VEHICLE_TYPES: VehicleType[] = ['sedan', 'suv', 'pickup', 'hatchback', 'minivan'];
const AUCTIONS: Auction[] = ['manheim', 'iaai', 'copart'];

const CURRENT_YEAR = new Date().getFullYear();
const PRODUCTION_YEARS = Array.from(
  { length: CURRENT_YEAR - LIMITS.minProductionYear + 1 },
  (_, index) => CURRENT_YEAR - index,
);

/**
 * USA S2.4 — "Մաքսազերծման հաշվիչ" (Figma node 282:1699, file
 * 9Lq4XpWusTJj1VnM6laAZr — this section sits in an otherwise-unlinked part
 * of the file with no obvious parent page frame; found by walking sibling
 * node ids up from the heading text at 282:1704, not from a labeled page
 * frame). Figma mocks the 9-field form and a "Հաշվել" button and nothing past it, so
 * the result panel, formula and validation are ours. Customs amounts are legally binding, so
 * no rate is built in: duty %, VAT %, excise per cm³ by age band and the exchange rate (with
 * its source and date) all come from the admin `finance.customs` setting. While one is blank
 * the calculator shows what it can work out and hands the rest to a specialist through the
 * Universal lead popup, the same hand-off every other "exact number" moment on the site uses.
 * The math lives in `lib/customs.ts` (tested); this file is the form and the breakdown.
 *
 * The "Աճուրդ" toggle shows the Manheim / IAAI / Copart marks from Figma 478:1954
 * (an older mock had mislabeled bank logos there, which is why it used text before).
 *
 * Auction-location options reuse `usa.stateClocks.states` — the same
 * curated US state list `UsaStateClocks` already offers — rather than a
 * second hardcoded list.
 */
const AUCTION_LOGOS: Record<(typeof AUCTIONS)[number], string> = {
  manheim: '/images/usa/auctions/manheim.png',
  iaai: '/images/usa/auctions/iaai.jpg',
  copart: '/images/usa/auctions/copart.png',
};

export function CustomsCalculator({
  rates,
  fallbackUsdToAmd,
  importCosts,
}: {
  rates: CustomsRates;
  /** The loan calculator's rate, used when no customs-specific rate is set. */
  fallbackUsdToAmd: number | null;
  /** Prices for the lines around customs (auction fee, transport, insurance, service). */
  importCosts: ImportCostSettings;
}) {
  const t = useMessages().usa.customsCalculator;
  const stateLabels = useMessages().usa.stateClocks.states;
  const { openUniversal } = useLeadWidgets();

  const [carValue, setCarValue] = useState('');
  const [auction, setAuction] = useState<Auction | null>(null);
  const [auctionLocation, setAuctionLocation] = useState('');
  const [transportFee, setTransportFee] = useState('');
  const [engineType, setEngineType] = useState<Powertrain | ''>(POWERTRAINS[0]);
  const [age, setAge] = useState<Age | ''>(AGES[0]);
  const [productionYear, setProductionYear] = useState(String(PRODUCTION_YEARS[0]));
  const [engineVolume, setEngineVolume] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType | ''>(VEHICLE_TYPES[0]);
  const [errors, setErrors] = useState<Partial<Record<CustomsField, CustomsErrorKey>>>({});
  const [result, setResult] = useState<CustomsResult | null>(null);

  const powertrainLabels = useMessages().common.carDetail.specs.powertrain;
  const stateLabelByKey = stateLabels as Record<string, string>;
  const stateOptions = useMemo(() => Object.entries(stateLabels), [stateLabels]);

  const toNumber = (raw: string) => {
    const trimmed = raw.trim();
    return trimmed === '' ? null : Number(trimmed);
  };

  function currentInput(): CustomsInput {
    return {
      carValueUsd: toNumber(carValue),
      transportUsd:
        toNumber(transportFee) ?? (vehicleType ? importCosts.transportUsd[vehicleType] : null),
      powertrain: engineType,
      age,
      productionYear: toNumber(productionYear),
      engineVolumeCm3: toNumber(engineVolume),
    };
  }

  function leadComment(): string {
    const lines = [
      [t.carValueLabel, carValue && `$${carValue}`],
      [t.auctionLabel, auction && t.auctionOptions[auction]],
      [t.auctionLocationLabel, auctionLocation && stateLabelByKey[auctionLocation]],
      [t.transportFeeLabel, transportFee && `$${transportFee}`],
      [t.engineTypeLabel, engineType && powertrainLabels[engineType]],
      [t.ageLabel, age && t.ageOptions[age]],
      [t.productionYearLabel, productionYear],
      [t.engineVolumeLabel, engineVolume],
      [t.vehicleTypeLabel, vehicleType && t.vehicleTypeOptions[vehicleType]],
    ]
      .filter(([, value]) => Boolean(value))
      .map(([label, value]) => `${label}: ${value}`);
    if (result?.status === 'ok') {
      lines.push(`${t.result.total}: ${formatAmd(result.breakdown.totalAmd)}`);
    }
    return [t.leadCommentHeading, ...lines].join('\n');
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const input = currentInput();
    const found = validateCustomsInput(input);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setResult(null);
      return;
    }
    setResult(computeCustoms(input, rates, fallbackUsdToAmd));
  }

  // The two fields describe one thing, so picking either keeps the other true to it.
  function changeProductionYear(year: string) {
    setProductionYear(year);
    setAge(ageBandForYear(Number(year), CURRENT_YEAR));
  }

  function changeAge(band: string) {
    setAge(band as Age);
    const year = PRODUCTION_YEARS.find((y) => ageBandForYear(y, CURRENT_YEAR) === band);
    if (year) setProductionYear(String(year));
  }

  function askSpecialist() {
    openUniversal({ sourceCta: 'usa-customs-calculator', comment: leadComment() });
  }

  const err = (field: CustomsField) => (errors[field] ? t.errors[errors[field]!] : null);

  return (
    <form
      onSubmit={handleSubmit}
      onChange={() => setErrors({})}
      noValidate
      className="flex flex-col gap-10"
    >
      <h2 className="type-h2 text-center text-ink">{t.heading}</h2>

      {/* Figma 282:1705: the fields sit in one white card (radius 32, padding 24 / 48). */}
      <div className="flex flex-col items-center gap-6 rounded-[32px] bg-white p-6 sm:px-12">
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t.carValueLabel} error={err('carValue')}>
            {(a11y) => <NumberInput {...a11y} value={carValue} onChange={setCarValue} prefix="$" />}
          </Field>

          <Field label={t.auctionLabel} group>
            {() => (
              <div className="flex h-14 items-center justify-between gap-2 rounded-[10px] bg-neutral-25 px-2 py-1.5 lg:h-9 lg:gap-1 lg:py-1">
                {AUCTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={auction === option}
                    onClick={() => setAuction(option)}
                    className={`flex h-full flex-1 lg:max-w-[90px] items-center justify-center rounded-[4px] bg-white p-1 text-[12px] lg:h-[29px] lg:p-0.5 font-semibold leading-[18px] text-neutral-900 transition-shadow ${
                      auction === option ? 'ring-2 ring-accent' : 'ring-1 ring-transparent'
                    }`}
                  >
                    {/* Figma 478:1955: the three auction houses' own marks, not text. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={AUCTION_LOGOS[option]}
                      alt={t.auctionOptions[option]}
                      className="h-full w-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </Field>

          <Field label={t.auctionLocationLabel}>
            {(a11y) => (
              <SelectInput
                {...a11y}
                value={auctionLocation}
                onChange={setAuctionLocation}
                placeholder={t.auctionLocationPlaceholder}
              >
                {stateOptions.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>

          <Field label={t.transportFeeLabel} error={err('transport')}>
            {(a11y) => (
              <NumberInput {...a11y} value={transportFee} onChange={setTransportFee} prefix="$" />
            )}
          </Field>
        </div>

        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <Field label={t.engineTypeLabel} error={err('engineType')}>
            {(a11y) => (
              <SelectInput
                {...a11y}
                value={engineType}
                onChange={(v) => setEngineType(v as Powertrain)}
              >
                {POWERTRAINS.map((option) => (
                  <option key={option} value={option}>
                    {powertrainLabels[option]}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>

          <Field label={t.ageLabel} error={err('age')}>
            {(a11y) => (
              <SelectInput {...a11y} value={age} onChange={changeAge}>
                {AGES.map((option) => (
                  <option key={option} value={option}>
                    {t.ageOptions[option]}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>

          <Field label={t.productionYearLabel} error={err('productionYear')}>
            {(a11y) => (
              <SelectInput {...a11y} value={productionYear} onChange={changeProductionYear}>
                {PRODUCTION_YEARS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>

          <Field label={t.engineVolumeLabel} error={err('engineVolume')}>
            {(a11y) => <NumberInput {...a11y} value={engineVolume} onChange={setEngineVolume} />}
          </Field>

          <Field label={t.vehicleTypeLabel}>
            {(a11y) => (
              <SelectInput
                {...a11y}
                value={vehicleType}
                onChange={(v) => setVehicleType(v as VehicleType)}
              >
                {VEHICLE_TYPES.map((option) => (
                  <option key={option} value={option}>
                    {t.vehicleTypeOptions[option]}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>
        </div>
        <button
          type="submit"
          className="inline-flex h-12 w-fit shrink-0 items-center justify-center rounded-pill bg-accent px-6 text-[14px] font-medium text-ink transition-colors duration-standard ease-expo hover:bg-accent-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {t.submit}
        </button>
      </div>

      {result && (
        <ImportCostPanel
          costs={computeImportCosts({
            carValueUsd: toNumber(carValue) ?? 0,
            vehicleType,
            transportOverrideUsd: toNumber(transportFee),
            settings: importCosts,
            customs: result,
          })}
          paymentSteps={importCosts.paymentSteps}
          insurancePercent={importCosts.insurancePercent}
        />
      )}

      {result && (
        <CustomsResultPanel
          result={result}
          rates={rates}
          fallbackUsdToAmd={fallbackUsdToAmd}
          onAsk={askSpecialist}
        />
      )}
    </form>
  );
}

// Figma 282:1709: 10px Regular labels, 12px in from the field's edge, 4px above the field.
const CALC_LABEL =
  'pl-3 text-[14px] font-normal leading-5 text-neutral-800 lg:text-[10px] lg:leading-4';

function Field({
  label,
  group,
  error,
  children,
}: {
  label: string;
  group?: boolean;
  error?: string | null;
  children: (props: FieldControlProps) => ReactNode;
}) {
  return (
    <UiField
      label={label}
      group={group}
      error={error}
      labelClassName={CALC_LABEL}
      className="gap-1"
    >
      {children}
    </UiField>
  );
}

function NumberInput({
  value,
  onChange,
  prefix,
  ...a11y
}: FieldControlProps & {
  value: string;
  onChange: (value: string) => void;
  prefix?: string;
}) {
  const clearLabel = useMessages().usa.customsCalculator.clear;
  return (
    <div
      className={`flex h-12 items-center gap-1 rounded-full bg-neutral-25 pl-4 pr-2 lg:h-9 lg:pl-3 ${a11y['aria-invalid'] ? 'ring-1 ring-error' : ''}`}
    >
      {prefix && (
        <span className="text-[16px] leading-6 text-neutral-800 lg:text-[12px] lg:leading-[18px]">
          {prefix}
        </span>
      )}
      <input
        {...a11y}
        type="number"
        min={0}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/^0+(?=\d)/, ''))}
        className="h-full w-full bg-transparent text-[16px] font-medium leading-6 lg:text-[12px] lg:leading-[18px] text-neutral-800 outline-none"
      />
      {value !== '' && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={clearLabel}
          className="flex size-6 shrink-0 items-center justify-center rounded-full text-neutral-700 hover:text-neutral-900"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <circle cx="6" cy="6" r="5.5" fill="currentColor" opacity="0.25" />
            <path
              d="M4 4l4 4M8 4 4 8"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
    </div>
  );
}

function SelectInput({
  value,
  onChange,
  placeholder,
  children,
  ...a11y
}: FieldControlProps & {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <select
        {...a11y}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full appearance-none rounded-full bg-neutral-25 pl-4 pr-8 text-[16px] font-medium leading-6 lg:h-9 lg:pl-3 lg:text-[12px] lg:leading-[18px] text-neutral-800 aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-error"
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {children}
      </select>
      {/* Figma 478:1949: a 12px chevron at the right edge of every dropdown. */}
      <svg
        aria-hidden="true"
        width="12"
        height="12"
        viewBox="0 0 12 12"
        fill="none"
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-neutral-700"
      >
        <path
          d="M3 4.5 6 7.5l3-3"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/** The whole import in one place: each cost line, the total, and when each payment is due. */
function ImportCostPanel({
  costs,
  paymentSteps,
  insurancePercent,
}: {
  costs: ReturnType<typeof computeImportCosts>;
  paymentSteps: ImportCostSettings['paymentSteps'];
  insurancePercent: number | null;
}) {
  const t = useMessages().usa.customsCalculator.importCosts;
  const locale = useLocale();
  const steps = paymentSteps
    .map((step) => step[locale] || step.hy)
    .filter((text) => text.trim() !== '');

  return (
    <section
      aria-labelledby="import-costs-heading"
      aria-live="polite"
      className="flex flex-col gap-5 rounded-[20px] bg-white p-6 text-neutral-700 lg:p-9"
    >
      <h3
        id="import-costs-heading"
        className="stretch-90 text-[20px] font-bold leading-8 text-neutral-900"
      >
        {t.heading}
      </h3>

      <dl className="flex flex-col gap-2 text-[14px] leading-6">
        {costs.lines.map((line) => (
          <Row
            key={line.key}
            label={t.lines[line.key]}
            formula={
              line.key === 'insurance' && insurancePercent !== null && line.usd !== null
                ? interpolate(t.insuranceFormula, { percent: String(insurancePercent) })
                : line.usd === null
                  ? t.toConfirmNote
                  : ''
            }
            value={line.usd === null ? t.toConfirm : formatUsd(line.usd)}
          />
        ))}
      </dl>

      <TotalBar
        label={costs.complete ? t.total : t.partialTotal}
        value={formatUsd(costs.knownTotalUsd)}
      >
        {!costs.complete && (
          <span className="text-[12px] leading-4 text-white/70">{t.partialNote}</span>
        )}
      </TotalBar>

      {steps.length > 0 && (
        <div>
          <h4 className="text-[14px] font-bold leading-6 text-neutral-900">{t.paymentHeading}</h4>
          <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5 text-[14px] leading-6">
            {steps.map((text, index) => (
              <li key={index}>{text}</li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

/** The breakdown: every line of the formula with its number, then the total and where the rate comes from. */
function CustomsResultPanel({
  result,
  rates,
  fallbackUsdToAmd,
  onAsk,
}: {
  result: CustomsResult;
  rates: CustomsRates;
  fallbackUsdToAmd: number | null;
  onAsk: () => void;
}) {
  const t = useMessages().usa.customsCalculator.result;
  const rate = rates.usdToAmd ?? fallbackUsdToAmd;
  const date = rates.rateDate
    ? new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(`${rates.rateDate}T00:00:00Z`))
    : null;
  // A rate that came from the admin's customs setting has a source/date to show; the fallback is
  // the loan calculator's rate, which has neither, and we say so rather than imply one.
  const rateLine =
    rate === null
      ? null
      : interpolate(t.rateLine, {
          rate: String(rate),
          source:
            rates.usdToAmd !== null ? (rates.rateSource ?? t.sourceUnknown) : t.sourceLoanRate,
          date: rates.usdToAmd !== null && date ? date : t.dateUnknown,
        });

  return (
    <section
      aria-labelledby="customs-result-heading"
      aria-live="polite"
      className="flex flex-col gap-5 rounded-[20px] bg-white p-6 text-neutral-700 lg:p-9"
    >
      <h3
        id="customs-result-heading"
        className="stretch-90 text-[20px] font-bold leading-8 text-neutral-900"
      >
        {t.heading}
      </h3>

      {result.status === 'ok' ? (
        <>
          <dl className="flex flex-col gap-2 text-[14px] leading-6">
            <Row
              label={t.customsValue}
              formula={interpolate(t.customsValueFormula, {
                usd: formatUsd(result.breakdown.customsValueUsd),
                rate: String(result.breakdown.usdToAmd),
              })}
              value={formatAmd(result.breakdown.customsValueAmd)}
            />
            <Row
              label={t.duty}
              formula={
                result.breakdown.exempt
                  ? t.exemptNote
                  : interpolate(t.dutyFormula, { percent: String(result.breakdown.dutyPercent) })
              }
              value={formatAmd(result.breakdown.dutyAmd)}
            />
            <Row
              label={t.excise}
              formula={
                result.breakdown.exempt
                  ? t.exemptNote
                  : interpolate(t.exciseFormula, {
                      volume: String(result.breakdown.engineVolumeCm3),
                      rate: String(result.breakdown.exciseAmdPerCm3),
                    })
              }
              value={formatAmd(result.breakdown.exciseAmd)}
            />
            <Row
              label={t.vat}
              formula={interpolate(t.vatFormula, { percent: String(result.breakdown.vatPercent) })}
              value={formatAmd(result.breakdown.vatAmd)}
            />
          </dl>
          {/* Tier 3 of the calculator hierarchy: the one dark block, total at 28–36px / 700. */}
          <TotalBar label={t.total} value={formatAmd(result.breakdown.totalAmd)}>
            <span className="text-[12px] leading-4 text-white/70">{t.formula}</span>
          </TotalBar>
        </>
      ) : (
        <>
          <p className="text-[14px] leading-6">{t.ratesMissing}</p>
          <p className="text-[14px] leading-6 tabular-nums">
            {interpolate(t.customsValueFormulaShort, { usd: formatUsd(result.customsValueUsd) })}
          </p>
        </>
      )}

      {rateLine && <p className="text-[12px] leading-4">{rateLine}</p>}
      <p className="text-[12px] leading-4">{t.disclaimer}</p>

      <button
        type="button"
        onClick={onAsk}
        className="inline-flex h-12 w-fit items-center justify-center rounded-pill bg-accent px-6 text-[14px] font-medium text-ink transition-colors duration-standard ease-expo hover:bg-accent-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {t.cta}
      </button>
    </section>
  );
}

function Row({ label, formula, value }: { label: string; formula: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
      <div className="min-w-0">
        <dt className="font-medium text-neutral-800">{label}</dt>
        {formula && <dd className="text-[12px] leading-4 tabular-nums">{formula}</dd>}
      </div>
      <dd className="font-medium tabular-nums text-neutral-900">{value}</dd>
    </div>
  );
}
