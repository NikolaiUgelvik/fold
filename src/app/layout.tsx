import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import type { ReactNode } from "react"
import "../index.css"

const archivo = localFont({
  src: "../../public/fonts/archivo-normal.woff2",
  weight: "400 700",
  variable: "--font-archivo",
})

export const metadata: Metadata = {
  title: "Fold — notebook maker",
  description: "Design notebook pages and prepare sheets for printing and binding in your browser.",
  icons: { icon: "/favicon.svg" },
}

export const viewport: Viewport = { colorScheme: "light dark" }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>{children}</body>
    </html>
  )
}
