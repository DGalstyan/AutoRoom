'use client';

import Image from 'next/image';
import { ArrowUpRightIcon } from '@/components/ui/icons';
import { useLeadWidgets } from '@/components/shared/LeadWidgetProvider';
import type { Bank } from '@/lib/banks';
import { withBankLogos } from '@/lib/bankLogo';
import { useMessages } from '@/components/shared/LocaleProvider';

/**
 * China S4 — partner-bank grid + AutoRoom's own in-house offer. `banks` is
 * the real admin-managed list (`GET /public/banks`); a bank with no
 * `logoUrl` yet falls back to a plain name badge instead of a dead/missing
 * logo. Pixel-matched to Figma node 101:403.
 */
/**
 * Figma 474:2499: the three logo boxes are not equal — Ameriabank 494px, IDBank 266px, Evoca
 * 490px (all 113px tall, 47px apart), in that order, each logo at its own height. Banks that
 * are not one of the three keep the equal-share fallback after them.
 */
const BANK_BOXES = [
  { match: /ameria/i, width: 494, logoH: 73 },
  { match: /\bid\s?bank/i, width: 266, logoH: 81 },
  { match: /evoca/i, width: 490, logoH: 89 },
];
const boxFor = (name: string) => BANK_BOXES.find((box) => box.match.test(name));
const boxRank = (name: string) => {
  const index = BANK_BOXES.findIndex((box) => box.match.test(name));
  return index === -1 ? BANK_BOXES.length : index;
};

export function ChinaFinancing({ banks }: { banks: Bank[] }) {
  const t = useMessages().china.financing;
  const { openUniversal } = useLeadWidgets();

  if (banks.length === 0) return null;

  // Figma's logo grid (node 101:412) holds exactly the 3 real partner
  // banks — AutoRoom's own offer is never a logo card there, it's the
  // separate in-house text block + CTA underneath.
  const partnerBanks = withBankLogos(banks.filter((bank) => !bank.inHouse)).sort(
    (a, b) => boxRank(a.name) - boxRank(b.name),
  );
  const hasInHouseOffer = banks.some((bank) => bank.inHouse);

  return (
    <div className="flex flex-col items-center gap-14 lg:gap-[100px]">
      <div className="flex w-full flex-col items-center gap-5 text-center">
        <h2 className="type-h2 text-center text-ink">{t.heading}</h2>
        <p className="stretch-85 max-w-[1344px] text-[18px] font-normal leading-[28px] text-ink sm:text-[24px] sm:leading-[36px]">
          {t.text}
        </p>

        {partnerBanks.length > 0 && (
          <div className="mt-4 flex w-full flex-col items-center gap-6">
            <p className="stretch-90 text-[24px] font-bold leading-[36px] text-black">
              {t.partnersHeading}
            </p>
            <div className="flex w-full flex-wrap items-center justify-center gap-4 lg:flex-nowrap lg:justify-between">
              {partnerBanks.map((bank) => {
                const box = boxFor(bank.name);
                return (
                  <div
                    key={bank.id}
                    style={box ? { ['--bank-w' as string]: `${box.width}px` } : undefined}
                    className={`flex h-[113px] min-w-[200px] items-center justify-center rounded-md bg-white p-3 ${
                      box ? 'flex-1 lg:w-[var(--bank-w)] lg:flex-none' : 'flex-1 lg:basis-0'
                    }`}
                  >
                    {bank.logoUrl ? (
                      <Image
                        src={bank.logoUrl}
                        alt={bank.name}
                        width={242}
                        height={81}
                        style={box ? { height: box.logoH } : undefined}
                        className="h-[89px] w-auto max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-[16px] font-medium text-neutral-800">{bank.name}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {hasInHouseOffer && (
        <div className="flex flex-col items-center gap-5 text-center">
          <p className="stretch-85 max-w-[1344px] text-[18px] font-normal leading-[28px] text-ink sm:text-[24px] sm:leading-[36px]">
            {t.inHouseText}
          </p>
          <button
            type="button"
            onClick={() => openUniversal({ sourceCta: 'china-financing-details' })}
            className="inline-flex h-12 items-center gap-1 rounded-pill bg-accent px-6 text-[14px] font-bold leading-5 text-ink transition-colors duration-standard hover:bg-accent-600"
          >
            {t.cta}
            <ArrowUpRightIcon className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}
