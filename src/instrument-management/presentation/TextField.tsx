interface TextFieldProps {
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  large?: boolean;
  wide?: boolean;
}

export function TextField({ label, value, error, onChange, placeholder, disabled, large, wide }: TextFieldProps) {
  return (
    <label className={`field ${wide ? 'wide' : ''} ${large ? 'large' : ''}`}>
      <span className="field-label">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      <span className="field-error">{error}</span>
    </label>
  );
}
