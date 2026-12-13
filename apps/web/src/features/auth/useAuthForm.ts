'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type ChangeEvent, type FormEvent, useState } from 'react';
import type { ZodType } from 'zod';
import { type FormErrors, toFormErrors } from './form-errors';

export const HOME_PATH = '/home';

interface AuthFormOptions<F extends string> {
  initialValues: Record<F, string>;
  /** Esquema por campo (de `@tc/shared`); su mensaje propio no se usa. */
  schemas: Record<F, ZodType>;
  /** Mensaje en inglés por campo, para la validación local y la del servidor. */
  fieldMessages: Record<F, string>;
  /**
   * Chequeos locales con mensaje propio, antes del esquema (p. ej. username reservado): devuelven
   * el mensaje si el valor no sirve.
   */
  fieldChecks?: Partial<Record<F, (value: string) => string | undefined>>;
  /** Códigos de error de la API propios del formulario. */
  codes?: Record<string, { field?: F; message: string }>;
  /** Llama a la API; lanza `ApiError` si no responde 2xx. */
  submit: (values: Record<F, string>) => Promise<void>;
}

/**
 * Estado de un formulario de acceso: valores controlados (nunca se pierde lo escrito), validación
 * local antes de enviar, errores del servidor por campo y redirección a /home al terminar.
 */
export function useAuthForm<F extends string>(options: AuthFormOptions<F>) {
  const router = useRouter();
  const [values, setValues] = useState(options.initialValues);
  const [errors, setErrors] = useState<FormErrors<F>>({ fields: {} });

  const mutation = useMutation({
    mutationFn: options.submit,
    onSuccess: () => {
      router.replace(HOME_PATH);
      router.refresh();
    },
    onError: (error) => setErrors(toFormErrors(error, options)),
  });

  const field = (name: F) => ({
    value: values[name],
    error: errors.fields[name],
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      setValues((current) => ({ ...current, [name]: value }));
      setErrors((current) => ({
        form: current.form,
        fields: { ...current.fields, [name]: undefined },
      }));
    },
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields: FormErrors<F>['fields'] = {};
    for (const name of Object.keys(values) as F[]) {
      const custom = options.fieldChecks?.[name]?.(values[name]);
      if (custom) fields[name] = custom;
      else if (!options.schemas[name].safeParse(values[name]).success)
        fields[name] = options.fieldMessages[name];
    }
    setErrors({ fields });
    if (Object.keys(fields).length === 0) mutation.mutate(values);
  };

  return { field, formError: errors.form, onSubmit, isPending: mutation.isPending };
}
