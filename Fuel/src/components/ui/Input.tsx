'use client';

import React, { forwardRef, useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { onVehiclesChange, vehicleSuggestions, type VehicleSuggestion } from '@/lib/search';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  wrapperClassName?: string;
  /** a search box: show the matching vehicles in a drop-down while typing */
  vehicleSuggestions?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      id,
      required,
      className,
      wrapperClassName,
      vehicleSuggestions: suggest,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;

    const describedBy = error ? errorId : helperText ? helperId : undefined;

    // ---- vehicle drop-down for search boxes ----
    const innerRef = useRef<HTMLInputElement | null>(null);
    const [open, setOpen] = useState(false);
    const [, setVersion] = useState(0);
    useEffect(() => (suggest ? onVehiclesChange(() => setVersion((n) => n + 1)) : undefined), [suggest]);
    const typed = String(props.value ?? '');
    const items: VehicleSuggestion[] = suggest && open ? vehicleSuggestions(typed) : [];
    const pick = (label: string) => {
      const el = innerRef.current;
      if (!el) return;
      // set the value the way typing does, so the page's own onChange runs
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(el, label);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      setOpen(false);
    };
    const setRefs = (el: HTMLInputElement | null) => {
      innerRef.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = el;
    };

    return (
      <div className={cn('flex flex-col gap-1.5', wrapperClassName)}>
        {label ? (
          <label htmlFor={inputId} className="text-sm font-medium text-gray-700">
            {label}
            {required ? (
              <span className="ms-0.5 text-danger" aria-hidden="true">
                *
              </span>
            ) : null}
          </label>
        ) : null}

        <div className="relative flex items-center">
          {leftIcon ? (
            <span
              className="pointer-events-none absolute start-3 inline-flex items-center text-gray-400"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          ) : null}

          <input
            ref={setRefs}
            id={inputId}
            required={required}
            aria-invalid={Boolean(error) || undefined}
            aria-required={required || undefined}
            aria-describedby={describedBy}
            className={cn(
              'h-10 w-full rounded-xl border bg-white px-3 text-sm text-ink placeholder:text-slate',
              'transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-offset-0',
              'disabled:cursor-not-allowed disabled:bg-mist disabled:text-ink-muted',
              error
                ? 'border-danger focus:border-danger focus:ring-danger/20'
                : 'border-line hover:border-slate focus:border-ocean focus:ring-ocean/20',
              leftIcon && 'ps-9',
              rightIcon && 'pe-9',
              className
            )}
            {...props}
            onFocus={(e) => {
              if (suggest) setOpen(true);
              props.onFocus?.(e);
            }}
            onBlur={(e) => {
              if (suggest) window.setTimeout(() => setOpen(false), 150);
              props.onBlur?.(e);
            }}
            onKeyDown={(e) => {
              if (suggest && e.key === 'Escape') setOpen(false);
              if (suggest && e.key === 'Enter' && items.length === 1) pick(items[0].label);
              props.onKeyDown?.(e);
            }}
            autoComplete={suggest ? 'off' : props.autoComplete}
            role={suggest ? 'combobox' : props.role}
            aria-expanded={suggest ? items.length > 0 : undefined}
          />

          {items.length > 0 ? (
            <ul
              role="listbox"
              className="absolute start-0 top-full z-30 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-line bg-white py-1 text-sm shadow-lg"
            >
              {items.map((it) => (
                <li key={it.label} role="option" aria-selected={false}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(it.label)}
                    className="flex w-full flex-col items-start px-3 py-2 text-start hover:bg-mist"
                  >
                    <span className="font-medium text-ink">{it.label}</span>
                    {it.detail ? <span className="text-xs text-ink-muted">{it.detail}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {rightIcon ? (
            <span
              className="pointer-events-none absolute end-3 inline-flex items-center text-gray-400"
              aria-hidden="true"
            >
              {rightIcon}
            </span>
          ) : null}
        </div>

        {error ? (
          <p id={errorId} role="alert" className="text-xs font-medium text-danger">
            {error}
          </p>
        ) : helperText ? (
          <p id={helperId} className="text-xs text-gray-500">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
