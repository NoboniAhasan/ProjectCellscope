/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Montserrat', '"Noto Sans Bengali"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Montserrat', '"Noto Sans Bengali"', 'sans-serif'],
      },
      colors: {
        background: 'hsl(var(--background) / <alpha-value>)',
        foreground: 'hsl(var(--foreground) / <alpha-value>)',
        card: 'hsl(var(--card) / <alpha-value>)',
        popover: 'hsl(var(--popover) / <alpha-value>)',
        muted: { DEFAULT: 'hsl(var(--muted) / <alpha-value>)', foreground: 'hsl(var(--muted-foreground) / <alpha-value>)' },
        primary: { DEFAULT: 'hsl(var(--primary) / <alpha-value>)', foreground: 'hsl(var(--primary-foreground) / <alpha-value>)' },
        secondary: 'hsl(var(--secondary) / <alpha-value>)',
        border: 'hsl(var(--border) / <alpha-value>)',
        ring: 'hsl(var(--ring) / <alpha-value>)',
        ink: { 950: '#05070f', 900: '#080c18', 800: '#0d1324', 700: '#141b30', 600: '#1d2641' },
        brand: {
          cyan: '#22d3ee',
          violet: '#8b5cf6',
          pink: '#f472b6',
          lime: '#a3e635',
          amber: '#fbbf24',
          red: '#ff4d6d',
        },
      },
      keyframes: {
        float: {
          '0%,100%': { transform: 'translate3d(0,0,0) scale(1)' },
          '50%': { transform: 'translate3d(40px,-50px,0) scale(1.1)' },
        },
        floatAlt: {
          '0%,100%': { transform: 'translate3d(0,0,0) scale(1.05)' },
          '50%': { transform: 'translate3d(-50px,40px,0) scale(0.95)' },
        },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        scan: { '0%': { top: '-5%' }, '100%': { top: '105%' } },
        gradientX: {
          '0%,100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        pulseGlow: {
          '0%,100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.08)' },
        },
        drift: {
          '0%,100%': { transform: 'translate(0,0)' },
          '50%': { transform: 'translate(6px,-8px)' },
        },
        dash: { to: { strokeDashoffset: '0' } },
      },
      animation: {
        float: 'float 18s ease-in-out infinite',
        floatAlt: 'floatAlt 22s ease-in-out infinite',
        shimmer: 'shimmer 1.6s infinite',
        scan: 'scan 2.2s linear infinite',
        gradientX: 'gradientX 6s ease infinite',
        pulseGlow: 'pulseGlow 3s ease-in-out infinite',
        drift: 'drift 7s ease-in-out infinite',
        dash: 'dash 1.8s ease forwards',
      },
    },
  },
  plugins: [],
};
