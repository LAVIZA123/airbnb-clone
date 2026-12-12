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
        airbnb: {
          red: '#FF385C',
          redHover: '#E31C5F',
          dark: '#222222',
          muted: '#717171',
          border: '#DDDDDD',
          subtleBorder: '#EBEBEB',
          bgSoft: '#F7F7F7',
        },
      },
      fontFamily: {
        sans: [
          'Circular',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        pill: '0 1px 2px rgba(0, 0, 0, 0.08), 0 4px 12px rgba(0, 0, 0, 0.05)',
        pillHover: '0 2px 4px rgba(0, 0, 0, 0.18)',
        modal: '0 8px 28px rgba(0, 0, 0, 0.28)',
      },
    },
  },
  plugins: [],
};

export default config;
