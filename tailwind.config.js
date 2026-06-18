/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cyan: { neon: '#22e1ff' },
        magenta: { neon: '#ff3df0' },
        sunset: { orange: '#ff7a3d', gold: '#ffd23d', hot: '#ff2e63' },
        panel: 'rgba(10, 14, 24, 0.72)',
      },
      fontFamily: {
        display: ['Orbitron', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"Share Tech Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        neon: '0 0 18px rgba(34, 225, 255, 0.35)',
        'neon-magenta': '0 0 18px rgba(255, 61, 240, 0.35)',
      },
    },
  },
  plugins: [],
};
