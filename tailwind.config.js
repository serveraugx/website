/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // SUZA brand tokens (green accent, as in the reference design)
        // Design tokens taken from the reference design (TU Dortmund)
        brand: {
          DEFAULT: 'rgb(var(--brand) / <alpha-value>)', // #639a00 green
          dark: 'rgb(var(--brand-dark) / <alpha-value>)',
          light: 'rgb(var(--brand-light) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)', // body text #3b3b3b
          muted: 'rgb(var(--ink-muted) / <alpha-value>)', // #595959
          strong: 'rgb(var(--ink-strong) / <alpha-value>)', // headings in tiles #1e1e1e
        },
        surface: {
          DEFAULT: 'rgb(var(--surface) / <alpha-value>)', // white
          gray: 'rgb(var(--surface-gray) / <alpha-value>)', // #f4f4f4 section band
          canvas: 'rgb(var(--surface-canvas) / <alpha-value>)', // #e6e6e6 outer boxed backdrop
          dark: 'rgb(var(--surface-dark) / <alpha-value>)', // footer #3b3b3b
        },
        line: 'rgb(var(--line) / <alpha-value>)', // #d8d8d8
        figure: {
          from: '#da8f1b',
          to: '#c96e05',
        },
        primary: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
          950: '#172554',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-fira-code)', 'monospace'],
      },
      maxWidth: {
        site: '1252px',
        frame: '1440px',
      },
      screens: {
        lg: '1025px', // reference design switches to desktop navigation at 1025px
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
  darkMode: 'class',
};
