/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f0f9f4",
          100: "#dcf2e3",
          500: "#15803d",
          600: "#166534",
          700: "#14532d",
        },
      },
    },
  },
  plugins: [],
};
