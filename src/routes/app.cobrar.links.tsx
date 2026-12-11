import {
  createFileRoute,
  Outlet,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { PageHeader } from "@/components/portal-shell";
import { RequiereEcartPay } from "@/features/integraciones/components/RequiereEcartPay";
import { SeccionTabs } from "@/shared/ui/seccion-tabs";

export const Route = createFileRoute("/app/cobrar/links")({
  beforeLoad: ({ location }) => {
    if (location.pathname.replace(/\/$/, "") === "/app/cobrar/links") {
      throw redirect({ to: "/app/cobrar/links/dashboard" });
    }
  },
  head: () => ({ meta: [{ title: "Links de pago" }] }),
  component: Layout,
});

const TABS = [
  { id: "dashboard", label: "Resumen" },
  { id: "productos", label: "Productos y links" },
] as const;

const TITULO = "Links de pago";
const DESCRIPCION =
  "Crea productos, genera links de cobro para compartir con tus clientes y sigue lo que cobraste.";

/** Los links se cobran con tarjeta, OXXO o SPEI del procesador de pagos: sin él no hay links. */
function Layout() {
  return (
    <RequiereEcartPay
      titulo={TITULO}
      descripcion={DESCRIPCION}
      aviso="Para crear links de pago primero activa los cobros con tarjeta en"
    >
      {() => <Contenido />}
    </RequiereEcartPay>
  );
}

function Contenido() {
  const navigate = useNavigate();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const tab = path.startsWith("/app/cobrar/links/productos") ? "productos" : "dashboard";
  return (
    <>
      <PageHeader title={TITULO} description={DESCRIPCION} />
      <SeccionTabs
        tabs={TABS}
        value={tab}
        onChange={(t) =>
          navigate({
            to: t === "productos" ? "/app/cobrar/links/productos" : "/app/cobrar/links/dashboard",
          })
        }
      />
      <Outlet />
    </>
  );
}
