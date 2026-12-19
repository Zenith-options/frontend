'use client';

import { useId } from 'react';
import { useTradeTicket } from './useTradeTicket';
import type { TradeTicketField, TradeTicketFormValues } from './types';

export default function TradeTicket() {
  const {
    values,
    errors,
    submitting,
    handleChange,
    handleSubmit,
  } = useTradeTicket();

  const baseId = useId();
  const quantityId = `${baseId}-quantity`;
  const priceId = `${baseId}-price`;
  const sideId = `${baseId}-side`;

  const quantityErrorId = `${quantityId}-error`;
  const priceErrorId = `${priceId}-error`;
  const sideErrorId = `${sideId}-error`;

  const fieldErrorId = (field: TradeTicketField): string | undefined => {
    switch (field) {
      case 'quantity':
        return quantityErrorId;
      case 'price':
        return priceErrorId;
      case 'side':
        return sideErrorId;
      default:
        return undefined;
    }
  };

  const describedBy = (field: TradeTicketField): string | undefined => {
    const error = errors[field];
    return error ? fieldErrorId(field) : undefined;
  };

  const setField = (field: TradeTicketField) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    handleChange(field, event.target.value as TradeTicketFormValues[TradeTicketField]);
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div>
        <label htmlFor={quantityId}>Quantity (contracts)</label>
        <input
          id={quantityId}
          name="quantity"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          value={values.quantity}
          onChange={setField('quantity')}
          aria-label="Quantity (contracts)"
          aria-invalid={errors.quantity ? true : undefined}
          aria-describedby={describedBy('quantity')}
        />
        {errors.quantity && (
          <p id={quantityErrorId} role="alert" aria-live="polite">
            {errors.quantity}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={priceId}>Price (USD per contract)</label>
        <input
          id={priceId}
          name="price"
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={values.price}
          onChange={setField('price')}
          aria-label="Price (USD per contract)"
          aria-invalid={errors.price ? true : undefined}
          aria-describedby={describedBy('price')}
        />
        {errors.price && (
          <p id={priceErrorId} role="alert" aria-live="polite">
            {errors.price}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={sideId}>Side (buy or sell)</label>
        <select
          id={sideId}
          name="side"
          value={values.side}
          onChange={setField('side')}
          aria-label="Side (buy or sell)"
          aria-invalid={errors.side ? true : undefined}
          aria-describedby={describedBy('side')}
        >
          <option value="buy">Buy</option>
          <option value="sell">Sell</option>
        </select>
        {errors.side && (
          <p id={sideErrorId} role="alert" aria-live="polite">
            {errors.side}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        aria-disabled={submitting}
        aria-busy={submitting}
      >
        {submitting ? 'Submitting…' : 'Submit order'}
      </button>
    </form>
  );
}