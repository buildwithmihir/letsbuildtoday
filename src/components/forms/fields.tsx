"use client";

const control =
  "w-full rounded-2xl border bg-card px-4 py-3.5 text-[16px] text-foreground outline-none transition-colors placeholder:text-foreground/35 focus:border-brand focus:ring-4 focus:ring-brand/15";

type Shared = {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  help?: string;
  children: React.ReactNode;
};

function Wrap({ id, label, required, error, help, children }: Shared) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-bold">
        {label}
        {required && <span className="text-brand"> *</span>}
      </label>
      {children}
      {help && !error && (
        <p id={`${id}-help`} className="mt-2 text-sm text-muted">
          {help}
        </p>
      )}
      {error && (
        <p
          id={`${id}-err`}
          role="alert"
          className="mt-2 text-sm font-semibold text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function describedBy(id: string, error?: string, help?: string) {
  if (error) return `${id}-err`;
  if (help) return `${id}-help`;
  return undefined;
}

type InputProps = {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: "text" | "email" | "tel" | "number" | "url";
  required?: boolean;
  placeholder?: string;
  error?: string;
  help?: string;
  maxLength?: number;
  autoComplete?: string;
};

export function TextField({
  id,
  label,
  value,
  onChange,
  type = "text",
  required,
  placeholder,
  error,
  help,
  maxLength,
  autoComplete,
}: InputProps) {
  return (
    <Wrap id={id} label={label} required={required} error={error} help={help}>
      <input
        id={id}
        name={id}
        // age uses a text box with a numeric keypad (no tiny up/down arrows)
        type={type === "number" ? "text" : type}
        inputMode={
          type === "number" ? "numeric" : type === "tel" ? "tel" : undefined
        }
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete={autoComplete}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error, help)}
        className={`${control} ${error ? "border-red-500" : "border-line"}`}
      />
    </Wrap>
  );
}

export function TextareaField({
  id,
  label,
  value,
  onChange,
  required,
  placeholder,
  error,
  help,
  maxLength,
}: Omit<InputProps, "type" | "autoComplete">) {
  return (
    <Wrap id={id} label={label} required={required} error={error} help={help}>
      <textarea
        id={id}
        name={id}
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error, help)}
        className={`${control} resize-y ${error ? "border-red-500" : "border-line"}`}
      />
    </Wrap>
  );
}

export function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  labels,
  required,
  error,
  help,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  // optional display names: the stored value stays the option, the screen shows the label
  labels?: Record<string, string>;
  required?: boolean;
  error?: string;
  help?: string;
  autoComplete?: string;
}) {
  return (
    <Wrap id={id} label={label} required={required} error={error} help={help}>
      <select
        id={id}
        name={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error, help)}
        className={`${control} ${error ? "border-red-500" : "border-line"} ${
          value === "" ? "text-foreground/35" : ""
        }`}
      >
        <option value="">Select…</option>
        {options.map((o) => (
          <option key={o} value={o} className="text-foreground">
            {labels?.[o] ?? o}
          </option>
        ))}
      </select>
    </Wrap>
  );
}

export function ChipsField({
  id,
  label,
  value,
  onChange,
  options,
  required,
  error,
}: {
  id: string;
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  options: readonly string[];
  required?: boolean;
  error?: string;
}) {
  const toggle = (opt: string) =>
    onChange(value.includes(opt) ? value.filter((v) => v !== opt) : [...value, opt]);

  return (
    <fieldset
      id={id}
      tabIndex={-1}
      aria-describedby={error ? `${id}-err` : undefined}
      className="outline-none"
    >
      <legend className="mb-2 text-sm font-bold">
        {label}
        {required && <span className="text-brand"> *</span>}
      </legend>
      <div className="flex flex-wrap gap-2.5">
        {options.map((opt) => {
          const on = value.includes(opt);
          return (
            <label
              key={opt}
              className={`cursor-pointer select-none rounded-full border px-4 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand ${
                on
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-card text-foreground hover:border-brand"
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={on}
                onChange={() => toggle(opt)}
              />
              {opt}
            </label>
          );
        })}
      </div>
      {error && (
        <p
          id={`${id}-err`}
          role="alert"
          className="mt-2 text-sm font-semibold text-red-600"
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function CheckField({
  id,
  checked,
  onChange,
  error,
  children,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3">
        <input
          id={id}
          name={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-[#e2590f]"
        />
        <span className="text-[15px] leading-relaxed text-foreground/85">
          {children}
        </span>
      </label>
      {error && (
        <p
          id={`${id}-err`}
          role="alert"
          className="mt-2 text-sm font-semibold text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}