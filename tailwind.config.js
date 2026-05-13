/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./component/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'bg-primary': '#121212',
        'bg-secondary': '#1e1e1e',
        'bg-header': '#252526',
        'text-main': '#e0e0e0',
        'text-muted': '#a0a0a0',
        'accent': '#007acc',
        'accent-hover': '#005f99',
        'border-color': '#333',
      },
    },
  },
  plugins: [],
}
