'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTradeTicket } from './useTradeTicket';
import type { TradeTicketField, TradeTicketFormValues } from './types';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true' && el.offsetParent !== null,
  );
}

interface UseFocusTrapOptions {
  isOpen: boolean;
  onClose: () => void;
}

function useFocusTrap<T extends HTMLElement>({ isOpen, onClose }: UseFocusTrapOptions) {
  const containerRef = useRef<T | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const container = containerRef.current;
    const focusable = getFocusableElements(container);
    if (focusable.length > 0) {
      focusable[0].focus();
    } else if (container) {
      container.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== 'Tab') return;

      const currentContainer = containerRef.current;
      const elements = getFocusableElements(currentContainer);
      if (!currentContainer || elements.length === 0) {
        event.preventDefault();
        currentContainer?.focus();
        return;
      }

      const first = elements[0];
      const last = elements[elements.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (active === first || !currentContainer.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !currentContainer.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      const previous = previouslyFocusedRef.current;
      if (previous && document.contains(previous)) {
        previous.focus();
      }
    };
  }, [isOpen, onClose]);

  return containerRef;
}

export interface TradeTicketProps {
  symbol: string;
  side: 'buy' | 'sell';
  quantity: number;
  price: number;
  onConfirm: () => void;
  onCancel: () => void;
  isOpen?: boolean;
}

export default function TradeTicket({
  symbol,
  side,
  quantity,
  price,
  onConfirm,
  onCancel,
  isOpen = true,
}: TradeTicketProps) {
  const {
    values,
    errors,
    submitting,
    handleChange,
    handleSubmit,
  } = useTradeTicket();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const titleId = useId();
  const confirmTitleId = useId();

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

  const handleCloseConfirm = useCallback(() => {
    setConfirmOpen(false);
    onCancel();
  }, [onCancel]);

  const dialogRef = useFocusTrap<HTMLDivElement>({
    isOpen: isOpen && confirmOpen,
    onClose: handleCloseConfirm,
  });

  const total = quantity * price;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <h3 id={titleId} className="text-base font-semibold text-slate-900">
        Trade Ticket
      </h3>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <dt className="text-slate-500">Symbol</dt>
        <dd className="font-medium text-slate-900">{symbol}</dd>
        <dt className="text-slate-500">Side</dt>
        <dd className="font-medium capitalize text-slate-900">{side}</dd>
        <dt className="text-slate-500">Quantity</dt>
        <dd className="font-medium text-slate-900">{quantity}</dd>
        <dt className="text-slate-500">Price</dt>
        <dd className="font-medium text-slate-900">{price.toFixed(2)}</dd>
        <dt className="text-slate-500">Total</dt>
        <dd className="font-medium text-slate-900">{total.toFixed(2)}</dd>
      </dl>

      <form onSubmit={handleSubmit} noValidate className="mt-4">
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

      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="button"
          className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
          onClick={() => setConfirmOpen(true)}
        >
          Review Order
        </button>
      </div>

      {isOpen && confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={confirmTitleId}
            tabIndex={-1}
            className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl outline-none"
          >
            <h4 id={confirmTitleId} className="text-lg font-semibold text-slate-900">
              Confirm {side} order
            </h4>
            <p className="mt-2 text-sm text-slate-600">
              You are about to {side} {quantity} {symbol} at {price.toFixed(2)} for a total of{' '}
              {total.toFixed(2)}.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                onClick={handleCloseConfirm}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
                onClick={() => {
                  setConfirmOpen(false);
                  onConfirm();
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}