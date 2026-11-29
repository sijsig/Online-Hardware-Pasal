import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/components/customer/cart-provider";
import { WebPushInitializer } from "@/components/web-push-initializer";

export const metadata: Metadata = {
  metadataBase: new URL("https://hardwareonlinepasal.com"),
  title: {
    default: "Hardware Online Pasal",
    template: "%s | Hardware Online Pasal",
  },
  description:
    "Find hardware products from nearby independent shops across Nepal.",
  openGraph: {
    title: "Hardware Online Pasal",
    description:
      "Find hardware products from nearby independent shops across Nepal.",
    url: "https://hardwareonlinepasal.com",
    siteName: "Hardware Online Pasal",
    locale: "en_NP",
    type: "website",
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Hardware Online Pasal",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#f97316" />
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body>
        <CartProvider>{children}</CartProvider>
        <WebPushInitializer />
      </body>
    </html>
  );
}
