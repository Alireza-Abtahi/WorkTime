import React, { useEffect, useState } from 'react';

interface MoneyInputProps {
  /** Stored amount (0 = nothing entered). */
  value: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  className?: string;
  placeholder?: string;
}

/**
 * Amount field that keeps what you type as text while editing.
 *
 * A plain controlled number input drops intermediate values like "0.5" (the
 * leading zero is re-parsed to 0 and wiped), so the text is kept locally and
 * only pushed out as a number — and only re-synced when the number coming back
 * really differs from what is on screen.
 */
export const MoneyInput: React.FC<MoneyInputProps> = ({
  value,
  onChange,
  ariaLabel,
  className = '',
  placeholder = '0',
}) => {
  const [text, setText] = useState(value > 0 ? String(value) : '');

  useEffect(() => {
    if (Number(text || 0) !== value) setText(value > 0 ? String(value) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        const next = e.target.value;
        setText(next);
        const n = Number(next);
        onChange(Number.isFinite(n) && n > 0 ? n : 0);
      }}
      className={className}
    />
  );
};
