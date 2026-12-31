/**
 * pieces.js
 * Three switchable, zero-dependency inline SVG chess piece sets.
 * Every piece uses viewBox="0 0 45 45" and is unmistakable when rotated 0° or 180°.
 * Styles:
 *   - 'staunton'   : Classic Staunton (detailed silhouette with sculpted horse-head Knight)
 *   - 'minimalist' : Minimalist Modern (clean geometric vector lines with crisp contrast)
 *   - 'bold'       : Bold Silhouette (high-contrast filled silhouettes with strong outlines)
 */

const PALETTES = {
  staunton: {
    w: { fill: '#fbf4e6', stroke: '#2d2016', accent: '#c9b498', eye: '#2d2016' },
    b: { fill: '#2c221c', stroke: '#120d09', accent: '#f3e5cc', eye: '#f3e5cc' }
  },
  minimalist: {
    w: { fill: '#ffffff', stroke: '#263038', accent: '#dce4ea', eye: '#263038' },
    b: { fill: '#1f2830', stroke: '#eef3f7', accent: '#eef3f7', eye: '#eef3f7' }
  },
  bold: {
    w: { fill: '#fffaf0', stroke: '#14110f', accent: '#14110f', eye: '#14110f' },
    b: { fill: '#161311', stroke: '#fff7e8', accent: '#fff7e8', eye: '#fff7e8' }
  }
};

function renderStaunton(type, color) {
  const { fill, stroke, accent, eye } = PALETTES.staunton[color];
  const sw = '1.5';
  const line = color === 'w' ? stroke : accent;

  switch (type) {
    case 'p':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
            fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M12.5 36.5h20" stroke="${line}" stroke-width="1.3" stroke-linecap="round" opacity="0.65"/>
        </svg>`;

    case 'r':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/>
            <path d="M34 14l-3 3H14l-3-3"/>
            <path d="M31 17v12.5H14V17"/>
            <path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/>
          </g>
          <path d="M11 14h23M14 17h17M14 29.5h17" stroke="${line}" stroke-width="1.2" stroke-linecap="round" opacity="0.78"/>
        </svg>`;

    case 'n':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <g stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
            <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
            <path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z" fill="${eye}" stroke="${eye}" stroke-width="0.9"/>
            <path d="M15.1 15.8c-.4.75-1.15 1.15-1.65.9-.5-.25-.55-1.1-.15-1.85.4-.75 1.15-1.15 1.65-.9.5.25.55 1.1.15 1.85z" fill="${eye}"/>
            <path d="M24.5 11.4c4.9 1.4 9.7 5.8 11.2 14.3 1 5.5 1.1 9.1 1.1 11.3" fill="none" stroke="${line}" stroke-width="1.35" opacity="0.72"/>
            <path d="M16 36.2h20.5" stroke="${line}" stroke-width="1.3" opacity="0.7"/>
          </g>
        </svg>`;

    case 'b':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.46 3-2 3-2z"/>
            <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
            <circle cx="22.5" cy="8" r="2.5"/>
          </g>
          <path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" fill="none" stroke="${line}" stroke-width="1.35" stroke-linecap="round"/>
        </svg>`;

    case 'q':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="6" cy="12" r="2"/>
            <circle cx="14" cy="9" r="2"/>
            <circle cx="22.5" cy="8" r="2"/>
            <circle cx="31" cy="9" r="2"/>
            <circle cx="39" cy="12" r="2"/>
            <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>
            <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
          </g>
          <path d="M11 29a35 35 1 0 1 23 0M12.5 31.5h20M11.5 34.5a35 35 1 0 0 22 0M10.5 37.5a35 35 1 0 0 24 0" fill="none" stroke="${line}" stroke-width="1.2" stroke-linecap="round"/>
        </svg>`;

    case 'k':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22.5 11.63V6M20 8h5" fill="none" stroke-width="2"/>
            <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>
            <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/>
          </g>
          <path d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" fill="none" stroke="${line}" stroke-width="1.25" stroke-linecap="round"/>
        </svg>`;
  }
}

function renderMinimalist(type, color) {
  const { fill, stroke, accent } = PALETTES.minimalist[color];
  const sw = '1.9';
  const line = color === 'w' ? stroke : accent;

  switch (type) {
    case 'p':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="22.5" cy="14" r="5.5"/>
            <path d="M14 38c0-7.5 3.8-13 8.5-13S31 30.5 31 38z"/>
          </g>
          <rect x="12" y="36" width="21" height="3.2" rx="1.6" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
        </svg>`;

    case 'r':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 10h5v4h3v-4h5v4h3v-4h5v8l-3 3v12l2.5 3v3h-22v-3l2.5-3V21l-3-3z"/>
          </g>
          <path d="M15 21h15M15 33h15" stroke="${line}" stroke-width="1.4" stroke-linecap="round" opacity="0.65"/>
        </svg>`;

    case 'n':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
            <path d="M13 38V29l-4.5-2.5L13 15l5.5-5.5L21 7l3 4c7.5 1.5 11.5 7.5 11.5 16v11z"/>
            <path d="M13 35.5h22.5" stroke="${line}" stroke-width="1.5"/>
          </g>
          <circle cx="19" cy="17.5" r="1.6" fill="${line}"/>
          <path d="M23.5 16c4 2.5 6.5 7 6.5 13.5" fill="none" stroke="${line}" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
        </svg>`;

    case 'b':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="22.5" cy="9" r="2.6"/>
            <path d="M22.5 12c-5.5 4.2-8.2 9.4-8.2 14.5 0 4 2.2 6.8 4.2 8.2L12.5 38.5h20l-6-3.8c2-1.4 4.2-4.2 4.2-8.2 0-5.1-2.7-10.3-8.2-14.5z"/>
          </g>
          <path d="M18.5 23l8-5.5" stroke="${line}" stroke-width="1.7" stroke-linecap="round"/>
          <path d="M15.5 34.5h14" stroke="${line}" stroke-width="1.4" stroke-linecap="round" opacity="0.65"/>
        </svg>`;

    case 'q':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 38l-4-20 8 7 6.5-13 6.5 13 8-7-4 20z"/>
            <circle cx="8" cy="15" r="2.2"/>
            <circle cx="22.5" cy="9.5" r="2.4"/>
            <circle cx="37" cy="15" r="2.2"/>
          </g>
          <path d="M12.5 34.5h20" stroke="${line}" stroke-width="1.5" stroke-linecap="round"/>
        </svg>`;

    case 'k':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22.5 6.5v8.5M18 10.5h9" fill="none" stroke-width="2.4"/>
            <path d="M13 38l-3-14c-.8-4.5 2.5-8.5 7-8.5 2.8 0 4.8 1.5 5.5 3 .7-1.5 2.7-3 5.5-3 4.5 0 7.8 4 7 8.5l-3 14z"/>
          </g>
          <path d="M13 34h19" stroke="${line}" stroke-width="1.5" stroke-linecap="round"/>
        </svg>`;
  }
}

function renderBold(type, color) {
  const { fill, stroke, accent } = PALETTES.bold[color];
  const sw = '2.4';

  switch (type) {
    case 'p':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <path d="M22.5 8.5c-3.2 0-5.8 2.5-5.8 5.6 0 1.9.9 3.5 2.3 4.5-4.3 1.7-7 6.3-7 13.4H10v5h25v-5h-2c0-7.1-2.7-11.7-7-13.4 1.4-1 2.3-2.6 2.3-4.5 0-3.1-2.6-5.6-5.8-5.6z"
            fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        </svg>`;

    case 'r':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <path d="M9.5 9h6v3.5h4V9h6v3.5h4V9h6v9.5l-4 3v11h3v5.5h-24V32.5h3v-11l-4-3z"
            fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        </svg>`;

    case 'n':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <path d="M12.5 38v-5.5l2.5-2.5c-1-3.5 4.5-5 4.5-8.5-2.5 1.5-4.5 4-7.5 3.5L7.5 23c0-3 4.5-9.5 7-12.5L17 6.5l3 2.5c9 .5 15.5 7.5 15.5 19.5V33l2 2v3z"
            fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
          <circle cx="17.2" cy="14.2" r="1.9" fill="${accent}"/>
        </svg>`;

    case 'b':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <circle cx="22.5" cy="8.5" r="3" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
          <path d="M22.5 11.5c-6.5 4-9.5 9.8-9.5 15.5 0 3.5 1.8 6 3.8 7.5H11v4.5h23v-4.5h-5.8c2-1.5 3.8-4 3.8-7.5 0-5.7-3-11.5-9.5-15.5z"
            fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
          <path d="M18.2 25.5l8.6-5.2" stroke="${accent}" stroke-width="2.2" stroke-linecap="round"/>
        </svg>`;

    case 'q':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <path d="M11 33.5L6.5 14l9 9 7-14 7 14 9-9L34 33.5v4.5H11z"
            fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
          <circle cx="6.5" cy="12" r="2.6" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
          <circle cx="22.5" cy="8" r="2.8" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
          <circle cx="38.5" cy="12" r="2.6" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
        </svg>`;

    case 'k':
      return `
        <svg viewBox="0 0 45 45" aria-hidden="true">
          <path d="M20 5.5h5v4h4v5h-4v3.5h-5v-3.5h-4v-5h4z" fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M11.5 33.5L8.5 22c-1.2-5 2.5-9 7.8-9 2.9 0 5.1 1.4 6.2 3.2 1.1-1.8 3.3-3.2 6.2-3.2 5.3 0 9 4 7.8 9l-3 11.5V38h-22z"
            fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
          <path d="M15 33.5h15" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
        </svg>`;
  }
}

export function getPieceSVG(type, color, style = 'staunton') {
  if (style === 'minimalist') return renderMinimalist(type, color);
  if (style === 'bold') return renderBold(type, color);
  return renderStaunton(type, color);
}

export function getPieceName(type) {
  const names = {
    p: 'Pawn',
    n: 'Knight',
    b: 'Bishop',
    r: 'Rook',
    q: 'Queen',
    k: 'King'
  };
  return names[type] || '';
}
