/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        nacos: {
          emerald: '#17604A',
          emeraldDark: '#104B39',
          white: '#FFFEFA',
          gold: '#17604A',
          goldDark: '#104B39',
        },
        dark: {
          50: '#F6F4ED',
          100: '#E9EDE5',
          200: '#D8DED3',
          300: '#BAC9BE',
          400: '#84998C',
          500: '#5D6C62',
          600: '#48554E',
          700: '#33483C',
          800: '#222D26',
          900: '#151B18',
        },
      },
      fontFamily: {
        sans: ['Source Sans 3', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      borderRadius: {
        xl: '0.5rem',
        '2xl': '0.75rem',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'skeleton': 'skeleton 1.5s ease-in-out infinite',
      },
      keyframes: {
        skeleton: {
          '0%': { backgroundColor: '#D8DED3' },
          '50%': { backgroundColor: '#BAC9BE' },
          '100%': { backgroundColor: '#D8DED3' },
        },
      },
    },
  },
  darkMode: 'class',
  plugins: [],
};