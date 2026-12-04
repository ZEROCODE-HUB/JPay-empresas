import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { DemoModeProvider } from "../contexts/demo-mode";
import { Toaster } from "@/components/ui/sonner";
import { PaginaError, PaginaNoEncontrada } from "@/shared/ui/pagina-error";
import { brand, pageTitle } from "@/brand/brand";

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <PaginaError
      onRetry={() => {
        router.invalidate();
        reset();
        window.location.reload();
      }}
    />
  );
}

// Las apps de mensajería solo muestran la imagen de vista previa con dirección absoluta.
const imagenAbsoluta = (() => {
  const base = import.meta.env.VITE_PUBLIC_APP_URL as string | undefined;
  try {
    return base ? new URL(brand.assets.ogImage.src, base).toString() : brand.assets.ogImage.src;
  } catch {
    return brand.assets.ogImage.src;
  }
})();

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: pageTitle() },
      {
        name: "description",
        content: [brand.description, brand.regulatoryNote].filter(Boolean).join(" "),
      },
      { name: "author", content: brand.name },
      { property: "og:title", content: pageTitle() },
      { property: "og:description", content: brand.description },
      { property: "og:type", content: "website" },
      { name: "twitter:title", content: pageTitle() },
      { name: "twitter:description", content: brand.description },
      { property: "og:image", content: imagenAbsoluta },
      { property: "og:image:width", content: String(brand.assets.ogImage.width) },
      { property: "og:image:height", content: String(brand.assets.ogImage.height) },
      { name: "twitter:image", content: imagenAbsoluta },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/svg+xml", href: brand.assets.isotipo },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      // Tipografías de la marca (src/brand/brand.json → fonts.stylesheets)
      ...brand.fontStylesheets.map((href) => ({ rel: "stylesheet", href })),
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: PaginaNoEncontrada,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es-MX">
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
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <DemoModeProvider>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
        <Toaster position="top-right" richColors />
      </DemoModeProvider>
    </QueryClientProvider>
  );
}
