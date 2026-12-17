import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Pinch",
  description: "Your Meals and what is in them.",
  appleWebApp: { capable: true, title: "Pinch", statusBarStyle: "default" },
};

// Draw under the notch and home bar; the layout pads itself with the safe-area insets.
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#fafaf9",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
