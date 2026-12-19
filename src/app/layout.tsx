import type { Metadata } from "next";
import { Geist } from "next/font/google";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { DeferredAddWorkerModal } from "@/components/shared/deferred-add-worker-modal";
import { LanguageProvider } from "@/context/language-context";
import { AuthProvider } from "@/context/auth-context";
import {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  getSiteUrl,
  safeJsonLdStringify,
} from "@/lib/seo";

const geist = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

export function generateMetadata(): Metadata {
  const siteUrl = getSiteUrl();

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: "WorkerHub - Find Local Electricians, Plumbers & Skilled Workers in Kerala",
      template: "%s | WorkerHub",
    },
    description:
      "Find trusted local electricians, plumbers, carpenters, painters, and skilled tradespeople in Koothattukulam, Piravom, Muvattupuzha, and nearby Kerala towns. Direct phone and WhatsApp contact with zero commission.",
    openGraph: {
      type: "website",
      locale: "en_IN",
      alternateLocale: ["ml_IN"],
      siteName: "WorkerHub",
      title: "WorkerHub - Find Local Electricians, Plumbers & Skilled Workers in Kerala",
      description:
        "Connect directly with verified local electricians, plumbers, carpenters, and home repair professionals in Koothattukulam and nearby Kerala towns.",
      url: siteUrl,
    },
    twitter: {
      card: "summary",
      title: "WorkerHub - Find Local Workers in Kerala",
      description:
        "Direct phone and WhatsApp contact for local electricians, plumbers, carpenters, and technicians in Kerala.",
    },
    icons: {
      icon: [
        { url: "/icon.svg", type: "image/svg+xml" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      shortcut: "/icon.svg",
      apple: "/apple-touch-icon.png",
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "WorkerHub",
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1382744028249618";
  const clarityId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID?.trim().replace(/[^a-zA-Z0-9_-]/g, "");
  const siteUrl = getSiteUrl();
  const organizationJsonLd = buildOrganizationJsonLd(siteUrl);
  const webSiteJsonLd = buildWebSiteJsonLd(siteUrl);

  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <head>
        <noscript>
          <img
            height="1"
            width="1"
            style={{ display: "none" }}
            src={`https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1`}
            alt=""
          />
        </noscript>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(webSiteJsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-[#fcfdfd] text-slate-900">
        <Script
          id="meta-pixel"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init', '${pixelId}');fbq('track', 'PageView');`,
          }}
        />
        {clarityId && (
          <Script
            id="microsoft-clarity"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `(function(c,l,a,r,i,t,y){if(c[a]||l.querySelector('script[src^="https://www.clarity.ms/tag/"]'))return;c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "${clarityId}");`,
            }}
          />
        )}
        <LanguageProvider>
          <AuthProvider>
            <Header />
            <main className="flex-1 pb-16 sm:pb-0">{children}</main>
            <Footer />
            <DeferredAddWorkerModal />
          </AuthProvider>
        </LanguageProvider>
        <Analytics />
      </body>
    </html>
  );
}
