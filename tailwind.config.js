/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./**/*.{html,js}", "./src/**/*.{html,js}"],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'whatsapp-green': '#25D366',
        'whatsapp-green-dark': '#128C7E',
        'whatsapp-blue': '#34B7F1',
        'whatsapp-teal': '#075E54',
        'whatsapp-light-gray': '#F7F7F7',
        'whatsapp-dark-gray': '#303030',
        'whatsapp-message-green': '#DCF8C6',
        'whatsapp-message-gray': '#FFFFFF',
      },
      fontFamily: {
        'sans': ['Segoe UI', 'Helvetica Neue', 'Helvetica', 'Lucida Grande', 'Arial', 'Ubuntu', 'Cantarell', 'Fira Sans', 'sans-serif'],
      },
      animation: {
        'typing': 'typing 1.5s infinite',
        'bounce-subtle': 'bounceSubtle 2s infinite',
      },
      keyframes: {
        typing: {
          '0%, 60%, 100%': { opacity: '0' },
          '30%': { opacity: '1' },
        },
        bounceSubtle: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-2px)' },
        }
      }
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
  ],
}
