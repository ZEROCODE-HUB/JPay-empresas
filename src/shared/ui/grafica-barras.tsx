/**
 * Gráfica de barras de montos (nació en «Movimientos diarios» del portal): eje de montos corto,
 * etiquetas en el eje X, valor encima de cada barra cuando entran, tooltip con el monto completo
 * y leyenda con el total de cada serie.
 *
 * Archivo compartido: es idéntico en los repos del panel admin y del portal empresas (`npm run shared:check`).
 */
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney, formatMoneyCompact } from "../format";

export type SerieBarras = {
  key: string;
  label: string;
  /** Color CSS de la barra (p. ej. "var(--brand-primary-500)"). */
  color: string;
};

export type FilaBarras = { etiqueta: string; detalle?: string } & Record<
  string,
  number | string | undefined
>;

/** Con más barras que esto los valores no entran encima y solo quedan en el tooltip. */
const MAX_BARRAS_CON_VALOR = 12;

function totalSerie(data: FilaBarras[], key: string): number {
  return data.reduce((s, f) => s + (typeof f[key] === "number" ? (f[key] as number) : 0), 0);
}

export function GraficaBarras({
  data,
  series,
  alto,
  moneda,
  vacio = "No hay datos para el período seleccionado.",
}: {
  data: FilaBarras[];
  series: SerieBarras[];
  /** Alto en px; por defecto crece con la cantidad de barras (200 a 360). */
  alto?: number;
  /** Moneda de los montos si no es la del país. */
  moneda?: string;
  vacio?: string;
}) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">
        {vacio}
      </div>
    );
  }
  const conValores = data.length * series.length <= MAX_BARRAS_CON_VALOR;
  const dinero = (v: number) => formatMoney(v, { moneda });
  return (
    <div>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs mb-3">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} />
            {s.label}
            <span className="font-semibold tabular-nums">{dinero(totalSerie(data, s.key))}</span>
          </li>
        ))}
      </ul>
      <div
        className="w-full"
        style={{ height: alto ?? Math.max(200, Math.min(360, 40 * data.length)) }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: conValores ? 18 : 4, right: 4, left: 0, bottom: 0 }}
            barGap={1}
            barCategoryGap={data.length > 30 ? 2 : "15%"}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#D4D4D4" vertical={false} />
            <XAxis
              dataKey="etiqueta"
              tick={{ fontSize: 11, fill: "#5C5C5C" }}
              tickLine={false}
              axisLine={{ stroke: "#D4D4D4" }}
              interval="preserveStartEnd"
              minTickGap={8}
            />
            <YAxis
              tickFormatter={(v: number) => formatMoneyCompact(v)}
              tick={{ fontSize: 11, fill: "#5C5C5C" }}
              tickLine={false}
              axisLine={false}
              width={52}
            />
            <Tooltip
              cursor={{ fill: "rgba(0,0,0,0.04)" }}
              formatter={(value: number, key: string) => [
                dinero(value),
                series.find((s) => s.key === key)?.label ?? key,
              ]}
              labelFormatter={(_: string, filas: Array<{ payload?: FilaBarras }>) => {
                const f = filas?.[0]?.payload;
                return f?.detalle ?? f?.etiqueta ?? "";
              }}
              contentStyle={{
                borderRadius: 6,
                border: "1px solid #D4D4D4",
                boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                fontSize: 13,
              }}
              labelStyle={{ fontWeight: 600, marginBottom: 4 }}
            />
            {series.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.key}
                fill={s.color}
                radius={[2, 2, 0, 0]}
                maxBarSize={40}
              >
                {conValores && (
                  <LabelList
                    dataKey={s.key}
                    position="top"
                    formatter={(v: number) => (v ? formatMoneyCompact(v) : "")}
                    style={{ fontSize: 11, fill: "#3D3D3D", fontWeight: 600 }}
                  />
                )}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
