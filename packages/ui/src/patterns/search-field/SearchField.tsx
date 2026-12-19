import { Search } from 'lucide-react';
import type { Ref } from 'react';
import { cx } from '../../lib/cx';
import { Input } from '../../atoms/form/Input';
import styles from './SearchField.module.css';

export interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Accessible name; placeholders are not names. */
  label: string;
  placeholder?: string;
  className?: string;
  /** Lets the shell move the caret into the field, e.g. when a shortcut opens Search. */
  inputRef?: Ref<HTMLInputElement> | undefined;
  /** Focuses the field when it mounts, e.g. inside a picker popover. */
  autoFocus?: boolean | undefined;
}

/** A search input with the shared leading icon. */
export function SearchField({ value, onChange, label, placeholder, className, inputRef, autoFocus }: SearchFieldProps) {
  return (
    <div className={cx(styles['field'], className)} role="search">
      <Search size={14} aria-hidden="true" />
      <Input
        ref={inputRef}
        autoFocus={autoFocus}
        value={value}
        aria-label={label}
        placeholder={placeholder ?? label}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
