import { GeistSans } from 'geist/font/sans';

/** Geist's CSS variable, put on <html>: the one font of the whole site (owner, 2027-01-02; before: Inter). */
export const GEIST_VAR = GeistSans.variable;
/** Geist set again on a part of the page: search pages. */
export const GEIST_TEXT = `${GeistSans.variable} geist-text`;
/** Geist for everything inside, headings too: the footer. */
export const GEIST_ALL = `${GeistSans.variable} geist-text geist-all`;
