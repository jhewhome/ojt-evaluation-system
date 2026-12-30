import type { Metadata, Viewport } from "next";
import { BackToTop } from "@/components/back-to-top";
import "./globals.css";

export const metadata: Metadata = {
  title: "OJT Evaluation System — PUP Institute of Technology",
  description: "Evaluation instruments and tabulation for the PUP Institute of Technology practicum.",
  icons: {
    icon: "/ojt-logo.png",
    apple: "/ojt-logo.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        {children}
        <BackToTop />
      </body>
    </html>
  );
}
