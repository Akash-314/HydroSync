import type { Metadata } from 'next';
import { Space_Grotesk, Plus_Jakarta_Sans, Instrument_Serif, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { SiteLayoutWrapper } from '@/components/layout/site-layout-wrapper';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-jakarta',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['italic'],
  variable: '--font-instrument-serif',
  display: 'swap',
  fallback: ['Georgia', 'Cambria', 'Times New Roman', 'serif'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
  fallback: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://hydrosync.in';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    template: '%s | HydroSync Innovations LLP',
    default: 'HydroSync Innovations LLP | IoT, Embedded Systems & AI',
  },
  description:
    'HydroSync Innovations LLP operates in technology, IoT, Embedded Systems, AI, technical training, internships, projects and innovation.',
  keywords: [
    'HydroSync',
    'IoT',
    'Embedded Systems',
    'Edge AI',
    'Technical Internships',
    'Robotics',
    'Atal Tinkering Labs',
    'College MoUs',
  ],
  authors: [{ name: 'HydroSync Innovations LLP' }],
  creator: 'HydroSync Innovations LLP',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/images/logo/hydrosync-logo-mark.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: siteUrl,
    siteName: 'HydroSync Innovations LLP',
    title: 'HydroSync Innovations LLP | IoT, Embedded Systems & AI',
    description:
      'HydroSync Innovations LLP operates in technology, IoT, Embedded Systems, AI, technical training, internships, projects and innovation.',
    images: [
      {
        url: '/images/logo/hydrosync-logo.png',
        width: 928,
        height: 805,
        alt: 'HydroSync Innovations LLP Official Logo',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'HydroSync Innovations LLP | IoT, Embedded Systems & AI',
    description:
      'HydroSync Innovations LLP operates in technology, IoT, Embedded Systems, AI, technical training, internships, projects and innovation.',
    images: ['/images/logo/hydrosync-logo.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${plusJakartaSans.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-theme-bg text-theme-body antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SiteLayoutWrapper>{children}</SiteLayoutWrapper>
        </ThemeProvider>
      </body>
    </html>
  );
}

