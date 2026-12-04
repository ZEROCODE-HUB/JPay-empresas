import type { ReactNode } from "react";

/** Textos de las páginas de error de toda la app (también los usa el HTML de `error-page.ts`). */
export const TEXTOS_PAGINA_ERROR = {
  error: {
    titulo: "No se pudo cargar la página",
    detalle: "Algo falló de nuestro lado. Intenta recargar o vuelve al inicio.",
    reintentar: "Intentar de nuevo",
  },
  noEncontrada: {
    titulo: "Página no encontrada",
    detalle: "La página que buscas no existe o se cambió de lugar.",
  },
  irAlInicio: "Ir al inicio",
} as const;

const botonPrincipal =
  "inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90";
const botonSecundario =
  "inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent";

function Pantalla({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">{children}</div>
    </div>
  );
}

/** Página completa cuando la ruta no existe. */
export function PaginaNoEncontrada() {
  const t = TEXTOS_PAGINA_ERROR.noEncontrada;
  return (
    <Pantalla>
      <h1 className="font-display text-7xl font-bold text-foreground">404</h1>
      <h2 className="font-display mt-4 text-xl font-semibold text-foreground">{t.titulo}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{t.detalle}</p>
      <div className="mt-6">
        <a href="/" className={botonPrincipal}>
          {TEXTOS_PAGINA_ERROR.irAlInicio}
        </a>
      </div>
    </Pantalla>
  );
}

/** Página completa cuando falla la app entera (error de la raíz). */
export function PaginaError({ onRetry }: { onRetry: () => void }) {
  const t = TEXTOS_PAGINA_ERROR.error;
  return (
    <Pantalla>
      <h1 className="font-display text-xl font-semibold tracking-tight text-foreground">
        {t.titulo}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">{t.detalle}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={onRetry} className={botonPrincipal}>
          {t.reintentar}
        </button>
        <a href="/" className={botonSecundario}>
          {TEXTOS_PAGINA_ERROR.irAlInicio}
        </a>
      </div>
    </Pantalla>
  );
}
