/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          light: '#FFFDF6',
          DEFAULT: '#FFFDD0',
          dark: '#F2ECD9',
        },
        crimson: {
          light: '#9E2A2B',
          DEFAULT: '#6E1B24',
          dark: '#3E0B11',
        },
        sage: {
          light: '#A4B494',
          DEFAULT: '#728C69',
          dark: '#4B5E43',
        },
        tan: {
          light: '#E6C594',
          DEFAULT: '#C99E66',
          dark: '#966E3A',
        }
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'serif'],
        sans: ['"Outfit"', '"Inter"', 'sans-serif'],
        script: ['"Dancing Script"', '"Marck Script"', '"Satisfy"', 'cursive'],
      }
    },
  },
  plugins: [],
}
