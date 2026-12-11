/** @type {import('tailwindcss').Config} */

// كل الألوان الأساسية تُقرأ من متغيرات CSS (انظر src/styles/palettes.css)
// حتى يمكن تبديل لوحة ألوان الموقع من لوحة التحكم دون إعادة البناء
const scale = (name, steps) =>
  Object.fromEntries(steps.map((step) => [step, `rgb(var(--c-${name}-${step}) / <alpha-value>)`]));

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        white: 'rgb(var(--c-white) / <alpha-value>)',
        brand: scale('brand', STEPS),
        stone: scale('stone', [...STEPS, 950]),
        gold: 'rgb(var(--c-gold) / <alpha-value>)',
        // لون التمييز (10%) لأزرار الشراء والطلب
        accent: {
          DEFAULT: 'rgb(var(--c-accent) / <alpha-value>)',
          hover: 'rgb(var(--c-accent-hover) / <alpha-value>)',
          fg: 'rgb(var(--c-accent-fg) / <alpha-value>)',
        },
      },
      boxShadow: {
        soft: '0 12px 30px rgba(30, 20, 15, 0.12)',
      },
    },
  },
  plugins: [],
};
