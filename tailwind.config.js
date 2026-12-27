// Every color is a CSS variable set by the active skin (see src/skins.css), so
// skins and custom CSS may use any color syntax. `color-mix` is what keeps the
// opacity modifiers (`bg-blood/10`) working on top of that.
const token = (name) =>
  `color-mix(in srgb, var(--st-${name}) calc(<alpha-value> * 100%), transparent)`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // 'selector' keeps `dark:` at single-class specificity, so one `.st-*` rule
  // in a skin or in the user's CSS is enough to override it.
  darkMode: 'selector',
  // On touch screens a tap would leave `hover:` styles stuck.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        parchment: token('paper'),
        ink: token('ink'),
        blood: token('accent'),
        'on-accent': token('on-accent'),
        brass: token('highlight'),
        'on-brass': token('on-highlight'),
        'bar-brass': token('bar-highlight'),
        night: token('night'),
        raised: token('raised'),
        bar: token('bar'),
        'bar-text': token('bar-text'),
      },
      // The accent as text has to be read on the page, not only filled in.
      textColor: { blood: token('accent-text') },
      borderRadius: {
        DEFAULT: 'var(--st-radius)',
        lg: 'calc(var(--st-radius) * 2)',
      },
      fontFamily: {
        display: ['var(--st-font-display)'],
      },
    },
  },
  plugins: [],
}
