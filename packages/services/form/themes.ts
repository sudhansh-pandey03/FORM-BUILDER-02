/**
 * Ids of the looks a form can be shown in. The colours for each live in the web app
 * (apps/web/lib/form-themes.ts), which is typed against this list, so adding an id here
 * without a palette there fails type-checking.
 */
export const FORM_THEME_IDS = [
    'default',
    'ocean',
    'forest',
    'sunset',
    'rose',
    'lavender',
    'mint',
    'honey',
    'crimson',
    'slate',
    'sky',
    'coral',
    'sakura',
    'arctic',
    'sage',
    'coffee',
    'paper',
    'candy',
    'royal',
    'midnight',
    'graphite',
    'neon',
    'terminal',
    'aurora',
] as const

export type FormThemeId = (typeof FORM_THEME_IDS)[number]

export const DEFAULT_FORM_THEME: FormThemeId = 'default'
