/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                background: '#040b16',
                card: 'rgba(12, 22, 45, 0.6)',
                primary: '#3b82f6',
                secondary: '#8b5cf6',
                accent: '#06b6d4',
            },
            fontFamily: {
                sans: ['Inter', 'sans-serif'],
            },
        },
    },
    plugins: [],
}
