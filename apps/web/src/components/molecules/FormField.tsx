import { TextInput, type TextInputProps } from '@/components/atoms/TextInput';

export interface FormFieldProps extends Omit<TextInputProps, 'id' | 'invalid'> {
  id: string;
  label: string;
  /** Error del campo; se muestra debajo y se asocia con `aria-describedby`. */
  error?: string;
  'data-testid': string;
}

/** Etiqueta + campo + error. El error lleva el `data-testid` del campo con el sufijo `-error`. */
export function FormField({
  id,
  label,
  error,
  'data-testid': testId,
  ...inputProps
}: FormFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-bold text-muted">
        {label}
      </label>
      <TextInput
        id={id}
        data-testid={testId}
        invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      {error && (
        <p id={errorId} data-testid={`${testId}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
