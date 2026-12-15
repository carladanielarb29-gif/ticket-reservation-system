import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ReservationForm } from './ReservationForm';

function setup(props: Partial<Parameters<typeof ReservationForm>[0]> = {}) {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  render(<ReservationForm maxQuantity={5} unitPriceCents={4500} onSubmit={onSubmit} {...props} />);
  return {
    user,
    onSubmit,
    quantity: () => screen.getByLabelText('Quantity'),
    name: () => screen.getByLabelText('Full name'),
    email: () => screen.getByLabelText('Email'),
    submit: () => user.click(screen.getByRole('button', { name: 'Reserve tickets' })),
  };
}

describe('ReservationForm', () => {
  it('requires name and email', async () => {
    const form = setup();

    await form.submit();

    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(form.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects an invalid email format', async () => {
    const form = setup();
    await form.user.type(form.name(), 'Ada');
    await form.user.type(form.email(), 'ada@nowhere');

    await form.submit();

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(form.onSubmit).not.toHaveBeenCalled();
  });

  it.each([
    ['0', 'Quantity must be at least 1'],
    ['6', 'Only 5 tickets available'],
    ['', 'Enter how many tickets you want'],
  ])('rejects quantity "%s"', async (value, message) => {
    const form = setup();
    await form.user.clear(form.quantity());
    if (value) await form.user.type(form.quantity(), value);
    await form.user.type(form.name(), 'Ada');
    await form.user.type(form.email(), 'ada@example.com');

    await form.submit();

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(form.onSubmit).not.toHaveBeenCalled();
  });

  it('submits trimmed, typed values', async () => {
    const form = setup();
    await form.user.clear(form.quantity());
    await form.user.type(form.quantity(), '3');
    await form.user.type(form.name(), '  Ada Lovelace ');
    await form.user.type(form.email(), 'ada@example.com');

    await form.submit();

    await waitFor(() =>
      expect(form.onSubmit).toHaveBeenCalledWith(
        { quantity: 3, customerName: 'Ada Lovelace', customerEmail: 'ada@example.com' },
        expect.objectContaining({ setFieldError: expect.any(Function) }),
      ),
    );
  });

  it('shows the running total', async () => {
    const form = setup();
    expect(screen.getByText('$45.00')).toBeInTheDocument();

    await form.user.clear(form.quantity());
    await form.user.type(form.quantity(), '4');

    expect(screen.getByText('$180.00')).toBeInTheDocument();
  });

  it('does not quote a total for a quantity above availability', async () => {
    const form = setup();

    await form.user.clear(form.quantity());
    await form.user.type(form.quantity(), '9');

    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('lets the caller show server-side field errors', async () => {
    const form = setup({
      onSubmit: (_values, { setFieldError }) =>
        setFieldError('customerEmail', 'customerEmail must be a valid email address'),
    });
    await form.user.type(form.name(), 'Ada');
    await form.user.type(form.email(), 'ada@example.com');

    await form.submit();

    expect(await screen.findByText('customerEmail must be a valid email address')).toBeInTheDocument();
  });

  it('disables the submit button while submitting', () => {
    setup({ submitting: true });
    expect(screen.getByRole('button', { name: 'Reserving…' })).toBeDisabled();
  });

  it('calls onCancel', async () => {
    const onCancel = vi.fn();
    const form = setup({ onCancel });

    await form.user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalled();
  });
});
