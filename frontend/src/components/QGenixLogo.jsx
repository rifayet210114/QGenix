import React from 'react';

/**
 * QGenixLogo — Renders the official QGenix brand logo with automatic dark/light adaptation.
 * @param {'full' | 'icon'} variant - 'full' renders the horizontal logo + wordmark; 'icon' renders the Q emblem only.
 * @param {number | string} height - Target logo height (defaults to 38).
 * @param {string} className - Optional extra CSS classes.
 * @param {object} style - Optional extra inline styles.
 */
export default function QGenixLogo({ variant = 'full', height = 38, className = '', style = {} }) {
  const heightValue = typeof height === 'number' ? `${height}px` : height;

  if (variant === 'icon') {
    return (
      <img
        src="/qgenix-icon.png"
        alt="QGenix"
        className={`qgenix-logo-icon ${className}`.trim()}
        style={{
          height: heightValue,
          width: heightValue,
          objectFit: 'contain',
          display: 'block',
          flexShrink: 0,
          ...style,
        }}
      />
    );
  }

  return (
    <span
      className={`qgenix-logo-wrap ${className}`.trim()}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        flexShrink: 0,
        lineHeight: 0,
        ...style,
      }}
    >
      <img
        src="/qgenix-logo-dark.png"
        alt="QGenix"
        className="qgenix-logo-img qgenix-logo-dark"
        style={{
          height: heightValue,
          width: 'auto',
          maxWidth: '100%',
          objectFit: 'contain',
        }}
      />
      <img
        src="/qgenix-logo-light.png"
        alt="QGenix"
        className="qgenix-logo-img qgenix-logo-light"
        style={{
          height: heightValue,
          width: 'auto',
          maxWidth: '100%',
          objectFit: 'contain',
        }}
      />
    </span>
  );
}
