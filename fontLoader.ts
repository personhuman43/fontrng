import type { FontDef } from '../game/types';

const loadedGoogleFonts = new Set<string>(['Bricolage Grotesque', 'Plus Jakarta Sans', 'JetBrains Mono']);

/**
 * Dynamically injects a Google Fonts stylesheet for any rollable font on demand.
 */
export function ensureFontLoaded(font: FontDef): void {
  if (!font.googleFont || typeof document === 'undefined') return;
  if (loadedGoogleFonts.has(font.googleFont)) return;
  loadedGoogleFonts.add(font.googleFont);

  const encoded = encodeURIComponent(font.googleFont).replace(/%20/g, '+');
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
  document.head.appendChild(link);
}

/**
 * Preloads a batch of fonts cleanly (e.g., for the slot reel animation).
 */
export function ensureFontsBatchLoaded(fonts: FontDef[]): void {
  if (typeof document === 'undefined') return;
  const toLoad: string[] = [];
  for (const f of fonts) {
    if (f.googleFont && !loadedGoogleFonts.has(f.googleFont)) {
      loadedGoogleFonts.add(f.googleFont);
      toLoad.push(encodeURIComponent(f.googleFont).replace(/%20/g, '+'));
    }
  }
  if (toLoad.length === 0) return;

  // Load up to 15 families per stylesheet link
  for (let i = 0; i < toLoad.length; i += 15) {
    const chunk = toLoad.slice(i, i + 15);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${chunk.map((c) => `family=${c}`).join('&')}&display=swap`;
    document.head.appendChild(link);
  }
}

/**
 * Applies the player's equipped font to the entire game UI via root CSS variables.
 */
export function applyEquippedFontToUI(font: FontDef): void {
  ensureFontLoaded(font);
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--equipped-font', font.family);
  root.style.setProperty('--equipped-style', font.fontStyle ?? 'normal');
  root.style.setProperty('--equipped-tracking', font.letterSpacing ?? 'normal');
}
