import './globals.css';
import Link from 'next/link';

export const metadata = {
  title: 'Points Tracker: deal alerts for your card points',
  description: 'Transfer bonuses and award deals, matched to the cards and miles you hold.',
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wdth,wght@85..100,400..700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body>
        <header className="nav">
          <div className="wrap nav__bar">
            <a className="nav__logo" href="/"><span className="mark" aria-hidden="true" />Points Tracker</a>
            <nav className="nav__links" aria-label="App">
              <Link href="/deals">Deals</Link>
              <Link href="/route"><span className="hide-sm">Search a route</span><span className="show-sm">Search</span></Link>
              <Link href="/profile">Profile</Link>
            </nav>
          </div>
        </header>
        <main className="wrap app-main">{children}</main>
      </body>
    </html>
  );
}
