import React from "react"
import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import { Toaster } from "@/components/ui/sonner"

const _geist = Geist({ subsets: ["latin"] });
const _geistMono = Geist_Mono({ subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL('https://djregistration.berlinrecords.cloud'),
  openGraph: {
    title: 'Divertissement TechnoNacht Artist Registration',
    description: 'Register easily required information about yourself for futur events',
    url: 'https://djregistration.berlinrecords.cloud',
    siteName: 'Divertissement TechnoNacht Artist Registration',
  },
  title: 'Divertissement TechnoNacht Artist Registration',
  description: 'Register as an artist for upcoming events',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/favicon-32x32.png',
      } 
    ],
    apple: '/apple-touch-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`font-sans antialiased`}>
        {children}
        <Analytics />
        <Toaster />
      </body>
    </html>
  )
}
