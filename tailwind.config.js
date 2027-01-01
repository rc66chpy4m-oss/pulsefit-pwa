const channel = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  // Hover styles only where a pointer can hover: no sticky hover after a tap on iPhone
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        bg: channel('bg'),
        surface: channel('surface'),
        raised: channel('raised'),
        track: channel('track'),
        thumb: channel('thumb'),
        line: channel('line'),
        stage: 'rgb(var(--fig-stage) / <alpha-value>)',
        ink: { DEFAULT: channel('ink'), 2: channel('ink-2'), 3: channel('ink-3') },
        accent: { DEFAULT: channel('accent'), ink: channel('accent-ink'), on: channel('on-accent') },
        ok: { DEFAULT: channel('ok'), ink: channel('ok-ink'), on: channel('on-ok') },
        warn: { DEFAULT: channel('warn'), ink: channel('warn-ink') },
        danger: { DEFAULT: channel('danger'), ink: channel('danger-ink') },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"SF Pro Display"',
          'Inter',
          '"Segoe UI"',
          'system-ui',
          'sans-serif',
        ],
      },
      fontSize: {
        display: ['34px', { lineHeight: '40px', letterSpacing: '-0.022em', fontWeight: '700' }],
        title1: ['28px', { lineHeight: '34px', letterSpacing: '-0.02em', fontWeight: '700' }],
        title2: ['22px', { lineHeight: '28px', letterSpacing: '-0.016em', fontWeight: '700' }],
        title3: ['17px', { lineHeight: '22px', letterSpacing: '-0.01em', fontWeight: '600' }],
        body: ['15px', { lineHeight: '22px', letterSpacing: '-0.006em' }],
        sub: ['13px', { lineHeight: '18px' }],
        cap: ['11px', { lineHeight: '14px', letterSpacing: '0.005em' }],
      },
      borderRadius: {
        chip: '10px',
        ctl: '14px',
        card: '20px',
        sheet: '28px',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        float: 'var(--shadow-float)',
        sheet: 'var(--shadow-sheet)',
      },
      transitionDuration: { micro: '150ms', std: '280ms', sheet: '400ms' },
      transitionTimingFunction: { glide: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    },
  },
  plugins: [],
};
