import localFont from 'next/font/local';

// Not preloaded: it downloads when a page uses it, after the main text and pictures.
const inter = localFont({
  src: '../app/fonts/inter-latin-wght.woff2',
  variable: '--font-inter',
  weight: '100 900',
  // Inter is wider than Host Grotesk; drawn 5% smaller, rows and labels keep their room.
  declarations: [{ prop: 'size-adjust', value: '95%' }],
  display: 'swap',
  preload: false,
});

/** Inter's CSS variable, put on <html> so the whole site can use it as the body font. */
export const INTER_VAR = inter.variable;
/** Inter for the text inside (headings and names stay Geist): search pages (owner, 2026-12-21). */
export const INTER_TEXT = `${inter.variable} inter-text`;
/** Inter for everything inside, headings too: the footer (owner, 2026-12-21). */
export const INTER_ALL = `${inter.variable} inter-text inter-all`;
