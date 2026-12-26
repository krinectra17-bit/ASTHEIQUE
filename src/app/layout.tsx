import type { Metadata, Viewport } from 'next';
import { Playfair_Display, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { StoreProvider } from '@/context/store-context';
import { StorefrontShell } from '@/components/storefront/storefront-shell';
import { OrganizationJsonLd, WebSiteJsonLd } from '@/components/seo/json-ld';

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-playfair',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://aesthique.com').replace(/\/$/, '');

export const metadata: Metadata = {
  title: {
    default: 'AESTHIQUE — The cutest things, just a click away',
    template: '%s | AESTHIQUE',
  },
  description:
    'The cutest things, just a click away. Discover cute, trendy and everyday lifestyle essentials, gifts, plushies, stationery and drinkware at AESTHIQUE.',
  keywords: [
    'AESTHIQUE',
    'lifestyle essentials',
    'home decor',
    'minimalist ceramics',
    'luxury linen',
    'kitchen essentials',
    'mindful living',
  ],
  authors: [{ name: 'AESTHIQUE Studio' }],
  metadataBase: new URL(SITE_URL),
  openGraph: {
    title: 'AESTHIQUE — The cutest things, just a click away',
    description:
      'Discover cute, trendy and everyday essentials, plushies, drinkware, stationery and gifts at AESTHIQUE.',
    url: SITE_URL,
    siteName: 'AESTHIQUE',
    images: [
      {
        url: '/brand/aesthique-logo.png',
        width: 800,
        height: 800,
        alt: 'AESTHIQUE Emblem',
      },
    ],
    locale: 'en_IN',
    type: 'website',
  },
  icons: {
    icon: '/brand/aesthique-logo.png',
    apple: '/brand/aesthique-logo.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#30251F',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${playfair.variable} ${plusJakarta.variable}`}>
      <head>
        <OrganizationJsonLd />
        <WebSiteJsonLd />
      </head>
      <body className="min-h-screen flex flex-col justify-between selection:bg-aesthique-gold selection:text-white antialiased">
        <StoreProvider>
          <StorefrontShell>{children}</StorefrontShell>
        </StoreProvider>
      </body>
    </html>
  );
}
