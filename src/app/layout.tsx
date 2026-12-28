import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { DM_Sans, Instrument_Serif, JetBrains_Mono, Noto_Sans_Telugu } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';
import { LanguageProvider } from '@/components/LanguageProvider';
import { AuthProvider } from '@/components/AuthProvider';
import { IntroAnimation } from '@/components/IntroAnimation';

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-display-serif',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const notoSansTelugu = Noto_Sans_Telugu({
  subsets: ['telugu', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-telugu',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#05080f' },
    { media: '(prefers-color-scheme: light)', color: '#eef2f7' },
  ],
};

export const metadata: Metadata = {
  title: 'Scale Agent — Next-Gen AI Voice Operations',
  description:
    'Build, launch, and monitor multilingual outbound AI voice campaigns across India in Telugu, English, Hindi, Tamil, Odia, and Bengali.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${dmSans.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} ${notoSansTelugu.variable}`}
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>
              <IntroAnimation />
              {children}
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
        <Script src="/scale-logo.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
