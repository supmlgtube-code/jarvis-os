/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        jarvis: {
          50:  '#e0faff',
          100: '#b3f3ff',
          200: '#7deeff',
          300: '#3de8ff',
          400: '#00d4ff',
          500: '#00b8e6',
          600: '#008fb3',
          700: '#006680',
          800: '#003d4d',
          900: '#001a21',
        },
      },
      fontFamily: {
        mono: ['Courier New', 'Courier', 'monospace'],
      },
      animation: {
        'spin-slow': 'spin 8s linear infinite',
        'spin-reverse': 'spin-reverse 12s linear infinite',
        'pulse-glow': 'pulse-glow 2s ease-in-out infinite',
        'ping-slow': 'ping 3s cubic-bezier(0,0,0.2,1) infinite',
        'scan': 'scan 3s linear infinite',
      },
      keyframes: {
        'spin-reverse': {
          from: { transform: 'rotate(360deg)' },
          to:   { transform: 'rotate(0deg)' },
        },
        'pulse-glow': {
          '0%, 100%': { boxShadow: '0 0 20px rgba(0,212,255,0.3), 0 0 60px rgba(0,212,255,0.1)' },
          '50%':       { boxShadow: '0 0 40px rgba(0,212,255,0.6), 0 0 100px rgba(0,212,255,0.3)' },
        },
        'scan': {
          '0%':   { top: '0%', opacity: '0.6' },
          '50%':  { opacity: '1' },
          '100%': { top: '100%', opacity: '0.6' },
        },
      },
      boxShadow: {
        'jarvis': '0 0 30px rgba(0,212,255,0.4), 0 0 80px rgba(0,212,255,0.15)',
        'jarvis-lg': '0 0 60px rgba(0,212,255,0.5), 0 0 120px rgba(0,212,255,0.2)',
      },
    },
  },
  plugins: [],
};
