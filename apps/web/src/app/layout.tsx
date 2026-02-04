import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Toaster } from "@/components/ui/toaster";

const inter = Inter({ 
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "tilt - Synthetic Markets",
  description: "Fully collateralized synthetic price exposure. No leverage. No liquidations.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        {/* Critical base styles so the app is never completely unstyled if the main CSS bundle fails to load */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
              :root {
                --background: 240 20% 99%;
                --foreground: 240 10% 10%;
                --card: 0 0% 100%;
                --card-foreground: 240 10% 10%;
                --primary: 262 83% 58%;
                --primary-foreground: 0 0% 100%;
                --muted: 220 14% 96%;
                --muted-foreground: 240 5% 46%;
                --border: 240 6% 90%;
                --radius: 0.75rem;
              }
              body {
                background: hsl(var(--background));
                color: hsl(var(--foreground));
                min-height: 100vh;
                -webkit-font-smoothing: antialiased;
              }
            `,
          }}
        />
      </head>
      <body className={inter.className}>
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
