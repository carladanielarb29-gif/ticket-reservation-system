import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { useMemo } from 'react';
import { useForm, type FieldPath, type RegisterOptions } from 'react-hook-form';

import { formatPrice } from '../../utils/format';
import { buildReservationFormSchema, type ReservationFormValues } from './reservationFormSchema';

export interface ReservationFormHelpers {
  /** Lets the caller push server-side field errors back into the form. */
  setFieldError: (field: string, message: string) => void;
}

interface ReservationFormProps {
  maxQuantity: number;
  unitPriceCents: number;
  submitting?: boolean;
  onSubmit: (values: ReservationFormValues, helpers: ReservationFormHelpers) => void | Promise<void>;
  onCancel?: () => void;
}

const FORM_FIELDS: ReadonlyArray<FieldPath<ReservationFormValues>> = ['quantity', 'customerName', 'customerEmail'];

export function ReservationForm({
  maxQuantity,
  unitPriceCents,
  submitting = false,
  onSubmit,
  onCancel,
}: ReservationFormProps) {
  // Rebuilt when availability changes, e.g. after a 409 refreshes the tier.
  const schema = useMemo(() => buildReservationFormSchema(maxQuantity), [maxQuantity]);

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<ReservationFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { quantity: 1, customerName: '', customerEmail: '' },
    mode: 'onTouched',
  });

  // MUI wants the ref on the <input>, not on the wrapper, so swap `ref` for `inputRef`.
  const field = (name: FieldPath<ReservationFormValues>, options?: RegisterOptions<ReservationFormValues>) => {
    const { ref, ...rest } = register(name, options);
    return { ...rest, inputRef: ref };
  };

  const quantity = watch('quantity');
  // Only quote a total for a quantity we could actually sell.
  const total =
    Number.isInteger(quantity) && quantity > 0 && quantity <= maxQuantity
      ? formatPrice(quantity * unitPriceCents)
      : '—';

  const submit = handleSubmit((values) =>
    onSubmit(values, {
      setFieldError: (name, message) => {
        if ((FORM_FIELDS as readonly string[]).includes(name)) {
          setError(name as FieldPath<ReservationFormValues>, { type: 'server', message });
        }
      },
    }),
  );

  return (
    <Box component="form" noValidate onSubmit={submit} aria-label="Reservation form">
      <Stack spacing={2.5} sx={{ pt: 1 }}>
        <TextField
          id="reservation-quantity"
          label="Quantity"
          type="number"
          {...field('quantity', { valueAsNumber: true })}
          error={Boolean(errors.quantity)}
          helperText={errors.quantity?.message ?? `Up to ${maxQuantity} available`}
          slotProps={{ htmlInput: { min: 1, max: maxQuantity, step: 1 } }}
        />
        <TextField
          id="reservation-name"
          label="Full name"
          autoComplete="name"
          {...field('customerName')}
          error={Boolean(errors.customerName)}
          helperText={errors.customerName?.message}
        />
        <TextField
          id="reservation-email"
          label="Email"
          type="email"
          autoComplete="email"
          {...field('customerEmail')}
          error={Boolean(errors.customerEmail)}
          helperText={errors.customerEmail?.message}
        />

        <Typography aria-live="polite">
          Total: <strong>{total}</strong>
        </Typography>

        <Stack direction="row" spacing={1.5} justifyContent="flex-end">
          {onCancel && (
            <Button onClick={onCancel} color="inherit" disabled={submitting}>
              Cancel
            </Button>
          )}
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting ? 'Reserving…' : 'Reserve tickets'}
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}
