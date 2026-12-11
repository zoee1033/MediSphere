/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          DEFAULT: '#F5F1E8',
          soft: '#FAF8F3',
          warm: '#EDE6D8',
        },
        forest: {
          DEFAULT: '#174B3C',
          dark: '#103C36',
          light: '#236350',
        },
        sage: {
          DEFAULT: '#E5EDE5',
          muted: '#D5E2D6',
          border: '#D7DFD7',
        },
        cmd: {
          bg: '#0E2424',
          panel: '#153232',
          panelHover: '#1C4140',
          border: '#254C4B',
          mint: '#88C9B5',
          mintSoft: '#BCE3D6',
          text: '#F3F7F5',
          muted: '#9AB5AF',
        },
        ink: {
          DEFAULT: '#1A2421',
          muted: '#5E6B66',
          subtle: '#7B8782',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', '"Cormorant Garamond"', 'Georgia', 'serif'],
        script: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 2px 8px rgba(16, 60, 54, 0.04), 0 12px 28px -10px rgba(16, 60, 54, 0.08)',
        'card-dark': '0 4px 20px -4px rgba(0, 0, 0, 0.42)',
      },
      borderRadius: {
        card: '1.125rem',
      },
    },
  },
  plugins: [],
};
