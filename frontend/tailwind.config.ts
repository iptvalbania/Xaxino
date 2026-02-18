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
        casino: {
          bg: '#0a0a0f',
          surface: '#12121a',
          card: '#1a1a2e',
          border: '#2a2a3e',
          accent: '#6c47ff',
          'accent-hover': '#7c5aff',
          gold: '#f5c518',
          green: '#00d4aa',
          red: '#ff4757',
          blue: '#0abde3',
          purple: '#a855f7',
          neon: '#39ff14',
        },
      },
      backgroundImage: {
        'gradient-casino': 'linear-gradient(135deg, #0a0a0f 0%, #12121a 50%, #0a0a0f 100%)',
        'gradient-card': 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
        'gradient-accent': 'linear-gradient(135deg, #6c47ff 0%, #a855f7 100%)',
        'gradient-gold': 'linear-gradient(135deg, #f5c518 0%, #f09b00 100%)',
        'gradient-green': 'linear-gradient(135deg, #00d4aa 0%, #00b894 100%)',
      },
      animation: {
        'spin-slow': 'spin 3s linear infinite',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'float': 'float 3s ease-in-out infinite',
        'slide-up': 'slideUp 0.3s ease-out',
        'counter': 'counter 0.5s ease-out',
        'shake': 'shake 0.5s ease-in-out',
        'neon-flicker': 'neonFlicker 1.5s infinite alternate',
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(108, 71, 255, 0.4)' },
          '50%': { boxShadow: '0 0 40px rgba(108, 71, 255, 0.8)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        slideUp: {
          from: { transform: 'translateY(10px)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%': { transform: 'translateX(-10px)' },
          '40%': { transform: 'translateX(10px)' },
          '60%': { transform: 'translateX(-6px)' },
          '80%': { transform: 'translateX(6px)' },
        },
        neonFlicker: {
          '0%, 18%, 22%, 25%, 53%, 57%, 100%': {
            textShadow: '0 0 7px #fff, 0 0 10px #fff, 0 0 21px #fff, 0 0 42px #6c47ff, 0 0 82px #6c47ff',
          },
          '20%, 24%, 55%': { textShadow: 'none' },
        },
      },
      fontFamily: {
        casino: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'neon-accent': '0 0 20px rgba(108, 71, 255, 0.5)',
        'neon-green': '0 0 20px rgba(0, 212, 170, 0.5)',
        'neon-gold': '0 0 20px rgba(245, 197, 24, 0.5)',
        'neon-red': '0 0 20px rgba(255, 71, 87, 0.5)',
        'glass': '0 8px 32px rgba(0, 0, 0, 0.3)',
      },
    },
  },
  plugins: [],
};

export default config;
