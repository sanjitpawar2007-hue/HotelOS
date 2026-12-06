/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          forest: '#102A25',
          emerald: '#174B3A',
          amber: '#E7A64B',
          ivory: '#F5EFE4',
          charcoal: '#282B29',
          surface: '#FFFFFF',
          ink: '#18231F',
          muted: '#758078',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        numeric: ['Manrope', '"Plus Jakarta Sans"', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 14px -4px rgba(16, 42, 37, 0.08), 0 1px 3px rgba(16, 42, 37, 0.04)',
        elevated: '0 14px 36px -12px rgba(16, 42, 37, 0.16), 0 4px 12px -4px rgba(16, 42, 37, 0.06)',
        amber: '0 8px 24px -6px rgba(231, 166, 75, 0.4)',
      },
      borderRadius: {
        xl: '14px',
        '2xl': '18px',
        '3xl': '24px',
      },
    },
  },
  plugins: [],
};
