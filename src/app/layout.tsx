import type { Metadata, Viewport } from 'next'
import { Toaster } from '@/components/ui/sonner'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Baje Khaja Ghar · Orders', template: '%s · Baje Khaja Ghar' },
  description: 'Order, kitchen, menu and table management for Baje Khaja Ghar.',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { themeColor: '#9a4628', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  )
}
