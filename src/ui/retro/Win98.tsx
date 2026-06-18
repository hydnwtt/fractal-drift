// Retro '98 React primitives — thin wrappers over the design-system classes in
// retro98.css. Ported from the Claude Design "Retro '98 Design System" handoff
// (components/core/*). These skin the editing UI only; the render is untouched.

import React from 'react';

export const ICON = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`;

/** Beveled Win9x push button. `active` shows the pressed bevel + dotted marquee. */
export function Button({
  children,
  active = false,
  size = 'md',
  className = '',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  size?: 'sm' | 'md';
}) {
  return (
    <button
      type="button"
      className={`win-btn ${size === 'sm' ? 'win-btn-sm' : ''} ${active ? 'is-active' : ''} ${className}`}
      {...rest}
    >
      <span>{children}</span>
    </button>
  );
}

/** 16px native pixel icon (never anti-aliased). */
export function Icon({ name, size = 16 }: { name: string; size?: number }) {
  return (
    <img
      src={ICON(name)}
      alt=""
      width={size}
      height={size}
      style={{ imageRendering: 'pixelated', display: 'block' }}
    />
  );
}

/** Etched group box with a notched legend; optionally collapsible. */
export function Fieldset({
  legend,
  icon,
  collapsible = false,
  open = true,
  onToggle,
  children,
  className = '',
}: {
  legend: React.ReactNode;
  icon?: string;
  collapsible?: boolean;
  open?: boolean;
  onToggle?: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <fieldset className={`win-fieldset ${className}`}>
      <legend
        className="win-legend"
        onClick={collapsible ? onToggle : undefined}
        style={{ cursor: collapsible ? 'pointer' : 'default' }}
      >
        {collapsible && <span style={{ width: 9 }}>{open ? '−' : '+'}</span>}
        {icon && <Icon name={icon} size={16} />}
        {legend}
      </legend>
      {(!collapsible || open) && children}
    </fieldset>
  );
}

/** Sunken segmented status strip. */
export function StatusBar({
  segments,
}: {
  segments: { label: React.ReactNode; icon?: string; grow?: boolean }[];
}) {
  return (
    <div className="win-statusbar">
      {segments.map((s, i) => (
        <div
          key={i}
          className="win-status-cell"
          style={{ flex: s.grow ? 1 : '0 0 auto' }}
        >
          {s.icon && <Icon name={s.icon} size={16} />}
          {s.label}
        </div>
      ))}
    </div>
  );
}
