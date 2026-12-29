import { useState } from 'react';
import { TextField, type TextFieldProps } from '@mui/material';

/**
 * A numeric input that never starts as "0": zero or no value shows an empty field, and
 * leading zeros are dropped, so typing 50000 cannot become "050000". While focused it shows
 * exactly what was typed, so "0.5" can still be entered.
 */
export function NumberField({
  value,
  onValueChange,
  onBlur,
  ...props
}: Omit<TextFieldProps, 'value' | 'onChange' | 'type'> & {
  value: number | null | undefined;
  /** The typed text; '' when the field is cleared. */
  onValueChange: (raw: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <TextField
      {...props}
      type="number"
      value={draft ?? (value ? String(value) : '')}
      onChange={(event) => {
        const raw = event.target.value.replace(/^(-?)0+(?=\d)/, '$1');
        setDraft(raw);
        onValueChange(raw);
      }}
      onBlur={(event) => {
        setDraft(null);
        onBlur?.(event);
      }}
    />
  );
}
