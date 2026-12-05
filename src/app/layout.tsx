import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import { Toaster } from '@/components/ui/sonner'
import { ScrollToTop } from '@/components/scroll-to-top'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Baje Khaja Ghar · Orders', template: '%s · Baje Khaja Ghar' },
  description: 'Order, kitchen, menu and table management for Baje Khaja Ghar.',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { themeColor: '#9a4628', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-dvh">
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: `try{if(localStorage.theme==='dark'||(!localStorage.theme&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch{}` }}
        />
        {children}
        <ScrollToTop />
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  )
}
