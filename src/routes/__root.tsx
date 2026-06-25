import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { AuthProvider } from "@/contexts/AuthContext";
import { CartProvider } from "@/contexts/CartContext";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { JustAddedModal } from "@/components/shop/JustAddedModal";
import { ExitIntentPopup } from "@/components/ExitIntentPopup";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Ordo Cafés Especiais" },
      {
        name: "description",
        content:
          "Cafés especiais brasileiros de altitude, torrados artesanalmente em Curitiba. Cafés, assinatura semanal e blog sobre métodos e origens.",
      },
      { name: "author", content: "Ordo Cafés Especiais" },
      { name: "google-site-verification", content: "PJ8vDDS8k2VygofCbd7b7QmatP7YGFcM2xFPz_s1-3Y" },
      { property: "og:site_name", content: "Ordo Cafés Especiais" },
      { property: "og:title", content: "Ordo Cafés Especiais" },
      {
        property: "og:description",
        content:
          "Cafés especiais brasileiros de altitude, torrados artesanalmente. Cafés, assinatura semanal e blog.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Ordo Cafés Especiais" },
      {
        name: "twitter:description",
        content:
          "Cafés especiais brasileiros de altitude, torrados artesanalmente.",
      },
      { property: "og:image", content: "https://ordocafes.com.br/social.webp" },
      { name: "twitter:image", content: "https://ordocafes.com.br/social.webp" },
    ],
    scripts: [
      {
        src: "https://www.googletagmanager.com/gtag/js?id=G-EKD42HK1N9",
        async: true,
      },
      {
        children: `
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'G-EKD42HK1N9');
        `,
      },
      {
        children: `
          !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
          n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
          t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
          document,'script','https://connect.facebook.net/en_US/fbevents.js');
          fbq('init', '987737263515692');
          fbq('track', 'PageView');
        `,
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Ordo Cafés Especiais",
          url: "https://ordocafes.com.br",
          logo: "https://ordocafes.com.br/favicon.png",
          sameAs: ["https://instagram.com/ordocafes"],
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Ordo Cafés Especiais",
          url: "https://ordocafes.com.br",
        }),
      },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Inter:wght@300;400;500;600;700;800&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/favicon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return (
    <AuthProvider>
      <CartProvider>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <PaymentTestModeBanner />
        <SiteHeader />
        <main className="flex-1">
          <Outlet />
        </main>
        <SiteFooter />
        <JustAddedModal />
        <ExitIntentPopup />
      </div>
      </CartProvider>
    </AuthProvider>
  );
}
