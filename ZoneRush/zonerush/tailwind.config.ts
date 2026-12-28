import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0A0C0B', 2: '#111512', 3: '#171D18', 4: '#252D26' },
        ember: { DEFAULT: '#C9AD78', soft: '#E1C995', deep: '#9A7848' },
        volt: { DEFAULT: '#A5B18E', deep: '#7E8D67' },
        ice: { DEFAULT: '#A7B3AD', deep: '#788B82' },
        fuchsia: { 300: '#c8bacd', 400: '#b5a2bc', 500: '#8d7697' },
        slate: {
          100: '#F0EDE4',
          200: '#D9D5C9',
          300: '#B9B9AC',
          400: '#92958A',
          500: '#777B70',
          600: '#5E635A',
          700: '#41473F',
          800: '#292F2A',
          900: '#171C18',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'Arial', 'sans-serif'],
        display: ['var(--font-display)', 'Georgia', 'serif'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(201,173,120,.18), 0 12px 30px -22px rgba(201,173,120,.32)',
        card: '0 12px 34px -28px rgba(0,0,0,.9)',
      },
      backgroundImage: {
        grid: 'linear-gradient(rgba(224,211,182,.025) 1px, transparent 1px), linear-gradient(90deg, rgba(224,211,182,.025) 1px, transparent 1px)',
      },
      backgroundSize: { grid: '48px 48px' },
    },
  },
  plugins: [],
} satisfies Config;