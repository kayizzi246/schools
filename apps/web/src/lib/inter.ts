import localFont from 'next/font/local';

// The site's one font, so it is fetched first (owner, 2026-12-28).
const inter = localFont({
  src: '../app/fonts/inter-latin-wght.woff2',
  variable: '--font-inter',
  weight: '100 900',
  // Inter is wider than Host Grotesk; drawn 5% smaller, rows and labels keep their room.
  declarations: [{ prop: 'size-adjust', value: '95%' }],
  display: 'swap',
  preload: true,
});

/** Inter's CSS variable, put on <html>: the one font of the whole site. */
export const INTER_VAR = inter.variable;
/** Inter set again on a part of the page: search pages. */
export const INTER_TEXT = `${inter.variable} inter-text`;
/** Inter for everything inside, headings too: the footer (owner, 2026-12-21). */
export const INTER_ALL = `${inter.variable} inter-text inter-all`;
