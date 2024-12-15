import type { Metadata } from 'next'
import './globals.css'

export const runtime = 'nodejs'

export const metadata: Metadata = {
  title: 'BBGM Moneyball',
  description: 'Basketball GM analytics dashboard',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-text-primary antialiased">
        {children}
      </body>
    </html>
  )
}
