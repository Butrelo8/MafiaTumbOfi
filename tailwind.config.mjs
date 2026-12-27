/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}',
    // the game styles itself; scanned, its words add utilities to the other pages' CSS
    '!./src/pages/juego/**', '!./src/scripts/juego/**', '!./src/lib/juegoPatrones*.ts',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: 'var(--color-brand)',
          dark: 'var(--color-brand-dark)',
        },
      },
    },
  },
  plugins: [],
};
