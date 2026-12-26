import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        aesthique: {
          ivory: '#FFF9F7',
          ecru: '#FDF6F8',
          blush: '#FFF0F3',
          rosewash: '#FCE4EC',
          rose: '#E87A96',
          peach: '#F7DCD0',
          stone: '#F5ECE9',
          gold: '#C99A68',
          copper: '#B97852',
          espresso: '#30251F',
          dark: '#1C1613',
          beige: '#EFE1DB',
          white: '#FFFFFF',
          charcoal: '#221915',
          cream: '#FFF7F5',
          sand: '#DFCBC4',
          taupe: '#7D7065',
          muted: '#8C7E78',
          accent: '#A65E3E',
        },
      },
      fontFamily: {
        serif: ['var(--font-playfair)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'soft': '0 2px 12px rgba(48, 37, 31, 0.04)',
        'card': '0 6px 20px -4px rgba(185, 120, 82, 0.08)',
        'elevated': '0 20px 40px -15px rgba(48, 37, 31, 0.12)',
        'luxury': '0 10px 30px -10px rgba(48, 37, 31, 0.08)',
        'luxury-hover': '0 20px 40px -15px rgba(185, 120, 82, 0.18)',
        'gold-glow': '0 0 25px -5px rgba(201, 154, 104, 0.35)',
      },
      animation: {
        'fade-in': 'fadeIn 0.45s ease-out forwards',
        'slide-up': 'slideUp 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
