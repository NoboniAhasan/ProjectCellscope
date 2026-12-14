import { forwardRef, useId, type InputHTMLAttributes, type TextareaHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
}

export const Field = forwardRef<HTMLInputElement, FieldProps & InputHTMLAttributes<HTMLInputElement>>(function Field(
  { label, error, hint, icon, className, id, ...rest },
  ref,
) {
  const generatedId = useId();
  const fid = id ?? generatedId;
  const messageId = error || hint ? `${fid}-message` : undefined;
  return (
    <div>
      <label htmlFor={fid} className="label">
        {label}
      </label>
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</span>}
        <input
          id={fid}
          ref={ref}
          aria-invalid={!!error}
          aria-describedby={messageId}
          className={cn('input', icon && 'pl-10', error && 'input-error', className)}
          {...rest}
        />
      </div>
      {error ? <p id={messageId} className="mt-1.5 text-xs field-error">{error}</p> : hint ? <p id={messageId} className="mt-1.5 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
});

export const TextArea = forwardRef<HTMLTextAreaElement, FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function TextArea({ label, error, hint, className, id, ...rest }, ref) {
    const generatedId = useId();
    const fid = id ?? generatedId;
    const messageId = error || hint ? `${fid}-message` : undefined;
    return (
      <div>
        <label htmlFor={fid} className="label">
          {label}
        </label>
        <textarea
          id={fid}
          ref={ref}
          rows={3}
          aria-invalid={!!error}
          aria-describedby={messageId}
          className={cn('input resize-none', error && 'input-error', className)}
          {...rest}
        />
        {error ? <p id={messageId} className="mt-1.5 text-xs field-error">{error}</p> : hint ? <p id={messageId} className="mt-1.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    );
  },
);
