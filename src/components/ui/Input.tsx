import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

const field =
  "block w-full rounded-md border border-border bg-surface px-4 text-[0.9375rem] text-fg placeholder:text-muted/80 transition-colors hover:border-border-strong focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-invalid:border-danger disabled:opacity-60";

type FieldShellProps = {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  hideLabel?: boolean;
  id: string;
  children: ReactNode;
  className?: string;
};

function FieldShell({ label, hint, error, hideLabel, id, children, className }: FieldShellProps) {
  return (
    <div className={cn("grid gap-2", className)}>
      <label htmlFor={id} className={cn("text-sm font-medium text-fg", hideLabel && "sr-only")}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = ComponentProps<"input"> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  hideLabel?: boolean;
  wrapperClassName?: string;
};

export function Input({ label, hint, error, hideLabel, wrapperClassName, id, className, ...props }: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell {...{ label, hint, error, hideLabel, id: inputId }} className={wrapperClassName}>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        className={cn(field, "h-12", className)}
        {...props}
      />
    </FieldShell>
  );
}

type TextareaProps = ComponentProps<"textarea"> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  hideLabel?: boolean;
  wrapperClassName?: string;
};

export function Textarea({ label, hint, error, hideLabel, wrapperClassName, id, className, ...props }: TextareaProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell {...{ label, hint, error, hideLabel, id: inputId }} className={wrapperClassName}>
      <textarea
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        className={cn(field, "min-h-32 py-3 leading-relaxed", className)}
        {...props}
      />
    </FieldShell>
  );
}

type CheckboxProps = Omit<ComponentProps<"input">, "type"> & { label: ReactNode };

export function Checkbox({ label, id, className, ...props }: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <input
        id={inputId}
        type="checkbox"
        className="mt-0.5 size-4.5 shrink-0 cursor-pointer rounded-xs border-border-strong accent-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        {...props}
      />
      <label htmlFor={inputId} className="cursor-pointer text-sm leading-snug text-muted">
        {label}
      </label>
    </div>
  );
}
