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
        'navy-dark': '#0a0e27',
        'navy-900': '#0f1437',
        'navy-800': '#151b4d',
        'navy-700': '#1c2366',
        'navy-600': '#252f7e',
        'accent-purple': '#8b5cf6',
        'accent-blue': '#3b82f6',
        'accent-cyan': '#06b6d4',
      },
      backgroundImage: {
        'gradient-accent': 'linear-gradient(135deg, #8b5cf6 0%, #3b82f6 100%)',
        'gradient-subtle': 'linear-gradient(180deg, #0f1437 0%, #0a0e27 100%)',
      },
    },
  },
  plugins: [],
}
