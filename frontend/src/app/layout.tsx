import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/context/AuthContext';
import { CurrencyProvider } from '@/context/CurrencyContext';
import { LanguageProvider } from '@/context/LanguageContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'Airbnb | Vacation rentals, cabins, beach houses, & more',
  description:
    'Educational Airbnb clone featuring curated stays, availability calendars, interactive search, and SQLite persistence.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white font-sans text-[#222222] antialiased">
        <AuthProvider>
          <LanguageProvider>
            <CurrencyProvider>
              {children}
              <Toaster position="bottom-right" richColors closeButton />
            </CurrencyProvider>
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
