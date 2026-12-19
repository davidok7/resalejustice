import { useId, type ReactNode } from 'react';
import { Icon } from './icons';

interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string;
  htmlFor: string;
  children: ReactNode;
  optional?: boolean;
}

function FieldShell({ label, hint, error, htmlFor, children, optional }: FieldShellProps) {
  return (
    <div className={`field ${error ? 'field-invalid' : ''}`}>
      <label htmlFor={htmlFor}>
        {label}
        {optional ? <span className="field-optional"> (optional)</span> : null}
      </label>
      {children}
      {hint && !error ? <p className="field-hint">{hint}</p> : null}
      {error ? (
        <p className="field-error" role="alert">
          <Icon name="alert" size={14} /> {error}
        </p>
      ) : null}
    </div>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  type?: 'text' | 'email' | 'date' | 'number' | 'time';
  inputMode?: 'text' | 'decimal' | 'numeric' | 'email';
  min?: string;
  max?: string;
  step?: string;
  prefix?: string;
  multiline?: boolean;
  rows?: number;
  autoComplete?: string;
  maxLength?: number;
  dataQa?: string;
  id?: string;
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  error,
  optional,
  type = 'text',
  inputMode,
  min,
  max,
  step,
  prefix,
  multiline,
  rows = 4,
  autoComplete,
  maxLength,
  dataQa,
  id,
}: TextFieldProps) {
  const autoId = useId();
  const fieldId = id ?? `f-${autoId}`;
  return (
    <FieldShell label={label} hint={hint} error={error} htmlFor={fieldId} optional={optional}>
      {multiline ? (
        <textarea
          id={fieldId}
          className={`input ${error ? 'invalid' : ''}`}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          rows={rows}
          maxLength={maxLength}
          data-qa={dataQa}
        />
      ) : prefix ? (
        <div className={`input-prefix-wrap ${error ? 'invalid' : ''}`}>
          <span className="input-prefix" aria-hidden="true">{prefix}</span>
          <input
            id={fieldId}
            className="input input-with-prefix"
            type={type}
            inputMode={inputMode}
            min={min}
            max={max}
            step={step}
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
            autoComplete={autoComplete}
            data-qa={dataQa}
          />
        </div>
      ) : (
        <input
          id={fieldId}
          className={`input ${error ? 'invalid' : ''}`}
          type={type}
          inputMode={inputMode}
          min={min}
          max={max}
          step={step}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          maxLength={maxLength}
          data-qa={dataQa}
        />
      )}
    </FieldShell>
  );
}

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  hint?: string;
  error?: string;
  id?: string;
  dataQa?: string;
}

export function SelectField({ label, value, onChange, options, hint, error, id, dataQa }: SelectFieldProps) {
  const autoId = useId();
  const fieldId = id ?? `s-${autoId}`;
  return (
    <FieldShell label={label} hint={hint} error={error} htmlFor={fieldId}>
      <div className="select-wrap">
        <select id={fieldId} className={`input select ${error ? 'invalid' : ''}`} value={value} onChange={(e) => onChange(e.target.value)} data-qa={dataQa}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <span className="select-chevron" aria-hidden="true"><Icon name="down" size={16} /></span>
      </div>
    </FieldShell>
  );
}

interface SegmentedProps<T extends string> {
  label?: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  name: string;
}

export function Segmented<T extends string>({ label, value, onChange, options, name }: SegmentedProps<T>) {
  const gid = useId();
  return (
    <div className="field">
      {label ? <span className="field-label" id={`${gid}-label`}>{label}</span> : null}
      <div className="seg" role="radiogroup" aria-labelledby={label ? `${gid}-label` : undefined} data-qa={`seg-${name}`}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            className={`seg-btn ${value === o.value ? 'active' : ''}`}
            onClick={() => onChange(o.value)}
            data-qa={`seg-${name}-${o.value}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface ToggleProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  dataQa?: string;
}

export function Toggle({ checked, onChange, label, dataQa }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={`toggle ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
      data-qa={dataQa}
    >
      <span className="toggle-track" aria-hidden="true"><span className="toggle-thumb" /></span>
      <span className="toggle-label">{label}</span>
    </button>
  );
}

interface CheckboxRowProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
  error?: string;
  dataQa?: string;
}

export function CheckboxRow({ checked, onChange, children, error, dataQa }: CheckboxRowProps) {
  const id = useId();
  return (
    <div className={`check-row ${error ? 'check-row-invalid' : ''}`}>
      <label htmlFor={`cb-${id}`} className="check-label">
        <input
          id={`cb-${id}`}
          type="checkbox"
          className="check-input"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          data-qa={dataQa}
        />
        <span className="check-box" aria-hidden="true"><Icon name="check" size={14} strokeWidth={3} /></span>
        <span className="check-text">{children}</span>
      </label>
      {error ? (
        <p className="field-error" role="alert">
          <Icon name="alert" size={14} /> {error}
        </p>
      ) : null}
    </div>
  );
}
