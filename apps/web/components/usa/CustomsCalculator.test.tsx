import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CustomsCalculator } from '@/components/usa/CustomsCalculator';
import { LocaleProvider } from '@/components/shared/LocaleProvider';
import { getMessagesForLocale } from '@/lib/i18n';
import type { CustomsRates } from '@/lib/customs';
import type { ImportCostSettings } from '@/lib/importCosts';

vi.mock('@/components/shared/LeadWidgetProvider', () => ({
  useLeadWidgets: () => ({ openUniversal: vi.fn() }),
}));

// Round, obviously-test numbers — the real prices live in admin, never in code.
const RATES: CustomsRates = {
  usdToAmd: 400,
  rateSource: null,
  rateDate: null,
  dutyPercent: 10,
  vatPercent: 20,
  exciseAmdPerCm3: { under3: 100, between3And5: 100, between5And10: 100, over10: 100 },
  evExempt: false,
};
const NO_COSTS: ImportCostSettings = {
  auctionFeeTiers: [],
  transportUsd: { sedan: null, suv: null, pickup: null, hatchback: null, minivan: null },
  insurancePercent: null,
  serviceFeeUsd: null,
  brokerFeeUsd: null,
  paymentSteps: [],
};

function renderCalculator(costs: ImportCostSettings) {
  return render(
    <LocaleProvider locale="en" messages={getMessagesForLocale('en')} enabledLocales={['en']}>
      <CustomsCalculator rates={RATES} fallbackUsdToAmd={null} importCosts={costs} />
    </LocaleProvider>,
  );
}

function calculate() {
  fireEvent.change(screen.getByLabelText('Car value'), { target: { value: '10000' } });
  fireEvent.change(screen.getByLabelText('Engine volume, cm³'), { target: { value: '2000' } });
  fireEvent.click(screen.getByRole('button', { name: 'Calculate' }));
}

describe('CustomsCalculator — total import cost', () => {
  it('marks every fee as to be confirmed while admin has entered none', () => {
    renderCalculator(NO_COSTS);
    calculate();
    expect(screen.getByRole('heading', { name: 'Total import cost' })).toBeInTheDocument();
    // Auction fee, transport, insurance, service fee and customs+broker.
    expect(screen.getAllByText('To be confirmed')).toHaveLength(5);
    expect(screen.getByText('Total of the confirmed lines')).toBeInTheDocument();
  });

  it('adds up the whole cost, and lists the payment steps, once the prices are set', () => {
    renderCalculator({
      auctionFeeTiers: [{ upToUsd: null, feeUsd: 900 }],
      transportUsd: { sedan: 1_000, suv: 1_000, pickup: 1_000, hatchback: 1_000, minivan: 1_000 },
      insurancePercent: 2,
      serviceFeeUsd: 300,
      brokerFeeUsd: 50,
      paymentSteps: [{ hy: 'Առաջին վճար', en: 'Pay within 1 day', ru: 'Оплата за 1 день' }],
    });
    calculate();
    expect(screen.queryByText('To be confirmed')).not.toBeInTheDocument();
    expect(screen.getByText('Total cost')).toBeInTheDocument();
    // 10,000 + 900 + 1,000 + 200 + 300 + (customs 1,648,000 AMD ÷ 400 = 4,120, + 50 broker)
    expect(screen.getByText('16,570 $')).toBeInTheDocument();
    expect(screen.getByText('Pay within 1 day')).toBeInTheDocument();
  });
});
