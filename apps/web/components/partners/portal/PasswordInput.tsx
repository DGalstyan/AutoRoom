'use client';

import { useState, type InputHTMLAttributes } from 'react';
import { EyeIcon, EyeOffIcon } from '@/components/ui/icons';
import { useMessages } from '@/components/shared/LocaleProvider';
import { FIELD_CLASSES } from '@/components/partners/portal/fields';

/** A password field with an eye button that shows or hides what was typed. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const t = useMessages().partners.portal.password;
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOffIcon : EyeIcon;

  return (
    <div className="relative">
      <input {...props} type={visible ? 'text' : 'password'} className={`${FIELD_CLASSES} pr-16`} />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? t.hide : t.show}
        aria-controls={props.id}
        className="absolute right-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-neutral-700 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Icon className="size-5" />
      </button>
    </div>
  );
}
