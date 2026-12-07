import './globals.css';
import Link from 'next/link';

export const metadata = { title: 'Points Tracker', description: 'Personal points & award flight alerts' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="nav">
          <Link href="/" className="brand">✈ Points Tracker</Link>
          <nav>
            <Link href="/">Deals</Link>
            <Link href="/route">Search a route</Link>
            <Link href="/onboarding">Profile</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
