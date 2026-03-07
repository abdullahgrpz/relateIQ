/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require("nativewind/preset")],
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: '#0A051A',
          bgLight: '#1A114A',
          purple: '#9D4EDD',
          pink: '#FF007F',
          blue: '#00F0FF',
          textMuted: '#B1A8D9',
          card: 'rgba(26, 17, 74, 0.6)'
        }
      }
    },
  },
  plugins: [],
}
