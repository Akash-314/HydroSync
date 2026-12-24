import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/data/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          // Official Light Theme Brand Palette
          primary: '#0B3970',
          secondary: '#0786C7',
          accent: '#24A5D5',
          'innovation-green': '#159B78',
          'light-bg': '#F3F8FC',
          'white-surface': '#FFFFFF',
          'heading-text': '#102E4A',
          'body-text': '#425B70',
          'muted-text': '#74899A',
          border: '#DCE7EF',

          // MIDNIGHT SKY Dark Theme Palette
          'midnight-imperial': '#00296B',
          'midnight-french': '#003F88',
          'midnight-azure': '#00509D',
          'midnight-yellow': '#FDC500',
          'midnight-gold': '#FFD500',
          'midnight-link': '#78B5DB',

          // Dark Surfaces & Borders
          'dark-bg': '#07152B',
          'dark-bg-alt': '#0A1B34',
          'dark-surface': '#0D2342',
          'dark-elevated': '#122D50',
          'dark-elevated-sec': '#18385C',
          'dark-border': '#244365',
          'dark-divider': '#1D3655',

          // Dark Typography
          'dark-heading': '#F5F7FB',
          'dark-body': '#CFD9E6',
          'dark-secondary': '#ACBDCF',
          'dark-muted': '#ACBDCF',

          // Semantic Aliases
          'dark-blue-accent': '#78B5DB',
          'dark-green-accent': '#159B78',
        },
        theme: {
          bg: 'rgb(var(--color-bg) / <alpha-value>)',
          'bg-alt': 'rgb(var(--color-bg-alt) / <alpha-value>)',
          surface: 'rgb(var(--color-surface) / <alpha-value>)',
          elevated: 'rgb(var(--color-elevated) / <alpha-value>)',
          'elevated-secondary': 'rgb(var(--color-elevated-secondary) / <alpha-value>)',
          heading: 'rgb(var(--color-heading) / <alpha-value>)',
          body: 'rgb(var(--color-body) / <alpha-value>)',
          text: 'rgb(var(--color-body) / <alpha-value>)',
          'secondary-text': 'rgb(var(--color-secondary-text) / <alpha-value>)',
          muted: 'rgb(var(--color-muted) / <alpha-value>)',
          border: 'rgb(var(--color-border) / <alpha-value>)',
          divider: 'rgb(var(--color-divider) / <alpha-value>)',
          primary: 'rgb(var(--color-primary) / <alpha-value>)',
          'primary-hover': 'rgb(var(--color-primary-hover) / <alpha-value>)',
          secondary: 'rgb(var(--color-secondary) / <alpha-value>)',
          link: 'rgb(var(--color-link) / <alpha-value>)',
          accent: 'rgb(var(--color-accent) / <alpha-value>)',
          'accent-gold': 'rgb(var(--color-accent-gold) / <alpha-value>)',
          'brand-imperial': 'rgb(var(--color-brand-imperial) / <alpha-value>)',
          innovation: 'rgb(var(--color-innovation) / <alpha-value>)',
          cta: 'rgb(var(--color-cta) / <alpha-value>)',
          'cta-text': 'rgb(var(--color-cta-text) / <alpha-value>)',
          'cta-hover': 'rgb(var(--color-cta-hover) / <alpha-value>)',
          success: 'rgb(var(--color-success) / <alpha-value>)',
          warning: 'rgb(var(--color-warning) / <alpha-value>)',
          error: 'rgb(var(--color-error) / <alpha-value>)',
        },
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgb(16 46 74 / 0.05), 0 1px 1px -1px rgb(16 46 74 / 0.03)',
        sm: '0 4px 10px -2px rgb(16 46 74 / 0.06), 0 1px 3px -1px rgb(16 46 74 / 0.04)',
        md: '0 10px 24px -6px rgb(16 46 74 / 0.09), 0 2px 6px -2px rgb(16 46 74 / 0.04)',
      },
      fontFamily: {
        heading: [
          'var(--font-space-grotesk)',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        display: [
          'var(--font-space-grotesk)',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        editorial: [
          'var(--font-instrument-serif)',
          'Georgia',
          'Cambria',
          'Times New Roman',
          'serif',
        ],
        body: [
          'var(--font-jakarta)',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        sans: [
          'var(--font-jakarta)',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          'var(--font-jetbrains-mono)',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      maxWidth: {
        container: '1240px',
      },
      borderRadius: {
        sm: '6px',
        md: '8px',
        lg: '10px',
        xl: '12px',
        '2xl': '16px',
      },
    },
  },
  plugins: [],
};

export default config;
