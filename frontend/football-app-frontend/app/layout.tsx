// app/layout.tsx

import './globals.css';
import { LeagueProvider } from '../contexts/LeagueContext'; // Adjust the import path as needed
import { Analytics } from '@vercel/analytics/next';

export const viewport = {themeColor:'#0f172a'}
export const metadata = {
  manifest:'/manifest.webmanifest',
  icons:{apple:'/icon-192.png',icon:'/icon-192.png'},
  title: 'Footbuzz | Football scores & standings',
  description: 'Football leagues and matches',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html:
        "try{if(localStorage.getItem('footbuzz.theme')==='dark')document.documentElement.classList.add('dark')}catch{}"
      }}/></head>
      <body>
        <LeagueProvider>
          {children}
        </LeagueProvider>
        <Analytics />
      </body>
    </html>
  );
}