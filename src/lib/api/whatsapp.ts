import { useQuery } from "@tanstack/react-query";
import { requireSupabase } from "@/lib/supabase";
import { DataAccessError } from "./errors";

/**
 * WhatsApp de atención que configura el admin (`parametros_globales.whatsapp_soporte`, migración
 * 1080). Solo dígitos con lada de país, o null si no hay.
 */
export async function getWhatsappSoporte(): Promise<string | null> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc("whatsapp_soporte");
  if (error) throw new DataAccessError(error);
  return typeof data === "string" && data ? data : null;
}

export function useWhatsappSoporte() {
  return useQuery({
    queryKey: ["whatsapp-soporte"],
    queryFn: getWhatsappSoporte,
    staleTime: 10 * 60_000,
  });
}

/** Enlace que abre WhatsApp con el mensaje escrito. */
export function urlWhatsapp(numero: string, texto: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

/** «+52 55 1234 5678» (México con 10 dígitos) o «+<número>». */
export function formatoWhatsapp(numero: string): string {
  const m = /^52(1)?(\d{2})(\d{4})(\d{4})$/.exec(numero);
  return m ? `+52 ${m[2]} ${m[3]} ${m[4]}` : `+${numero}`;
}
