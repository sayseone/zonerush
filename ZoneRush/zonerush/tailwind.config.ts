import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink:    { DEFAULT: '#0B0E14', 2: '#10151F', 3: '#161D2A', 4: '#1E2736' },
        ember:  { DEFAULT: '#FF6A2B', soft: '#FF8A4C', deep: '#E24E12' },
        volt:   { DEFAULT: '#B6FF3C', deep: '#8ADB15' },
        ice:    { DEFAULT: '#4DD8FF', deep: '#12A8D6' },
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
        display: ['ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(255,106,43,.35), 0 12px 40px -12px rgba(255,106,43,.55)',
        card: '0 1px 0 0 rgba(255,255,255,.04) inset, 0 18px 40px -24px rgba(0,0,0,.9)',
      },
      backgroundImage: {
        'grid': 'linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px)',
      },
      backgroundSize: { grid: '44px 44px' },
      keyframes: {
        pulseRing: { '0%': { transform: 'scale(.9)', opacity: '.7' }, '70%': { transform: 'scale(1.25)', opacity: '0' }, '100%': { opacity: '0' } },
        floaty: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
      },
      animation: { pulseRing: 'pulseRing 2.2s ease-out infinite', floaty: 'floaty 5s ease-in-out infinite' },
    },
  },
  plugins: [],
} satisfies Config;
