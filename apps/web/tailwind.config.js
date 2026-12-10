/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Paleta VetView — amostrada do selo oficial (apps/web/public/WhatsApp-Image-2026-12-09-at-16.20.18.jpeg).
        // Teal/petróleo do símbolo de radiação (#0182a2 → #035472) e azul dos blocos VIEW (#024c79, #016b79, #00517c).
        // Contraste branco-sobre-tom (WCAG): 500 = 4.85:1, 600 = 6.15:1, 700 = 7.85:1, 800 = 11.48:1, 900 = 14.21:1.
        brand: {
          50: "#edf7f8",
          100: "#d6ecef",
          200: "#aed9df",
          300: "#7ec2cb",
          400: "#3da2b0",
          500: "#0b7d8c",
          600: "#0a6b7d",
          700: "#095a68",
          800: "#073f4e",
          900: "#062f3b",
          950: "#04222b",
        },
        // Azul dos blocos "VIEW" do selo — acento secundário (ex.: links de destaque, estados informativos).
        accent: {
          50: "#eef6fb",
          100: "#d7e9f4",
          500: "#0e7490",
          600: "#036c8a",
          700: "#024c79",
          800: "#00517c",
          900: "#0a3a56",
        },
        // Cinza-azulado quase preto do nome em script do selo.
        ink: "#101820",
      },
    },
  },
  plugins: [],
};
