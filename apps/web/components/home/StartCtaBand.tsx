'use client';

import { CtaBand } from '@/components/home/CtaBand';
import { useLeadWidgets } from '@/components/shared/LeadWidgetProvider';
import { useMessages } from '@/components/shared/LocaleProvider';
import { WipeIn } from '@/components/ui/WipeIn';

/**
 * The black band between the direction picker and the weekly offers (Figma
 * `Text` 436:1893): "Չե՞ս գտել քո մեքենան. միասին սկսենք ընտրությունը" + the glass
 * "Ընտրել" button. It is the old floating sticky CTA's copy, now an in-page band.
 * The heading starts clipped to a 25px box and wipes open (Figma 429:250 → 429:254).
 * Opens the Quiz, like the sticky CTA did.
 */
export function StartCtaBand() {
  const t = useMessages().common.stickyCta;
  const { openQuiz } = useLeadWidgets();
  return (
    <CtaBand
      heading={<WipeIn>{t.label}</WipeIn>}
      buttonLabel={t.button}
      buttonTone="glass"
      onClick={() => openQuiz({ sourceCta: 'home-start-band' })}
    />
  );
}
