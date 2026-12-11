/* eslint-disable @typescript-eslint/no-explicit-any -- amCharts se importa dinámicamente y sus objetos de mapa no se tipan acá */
import { useEffect, useRef } from "react";
import type { ResumenProvincia } from "../../util/provincias";
import { formatCurrencyARS } from "../../util/format";
import { colorPara, umbrales as calcularUmbrales } from "./mapColors";

interface MapaArgentinaProps {
  /** Provincias con hoteles (null mientras carga o si falló la consulta: todo en gris). */
  resumen: ResumenProvincia[] | null;
  /** Recibe el código ISO de la provincia (p. ej. `AR-X`). Solo se llama para provincias con hoteles. */
  onProvinciaSelect: (id: string) => void;
}

function textoTooltip(nombre: string, r: ResumenProvincia | undefined): string {
  if (!r) return `${nombre}\nSin hoteles disponibles`;
  const hoteles = `${r.hoteles} ${r.hoteles === 1 ? "hotel" : "hoteles"}`;
  const precio = r.precioDesde !== undefined ? ` · desde ${formatCurrencyARS(r.precioDesde)}` : "";
  return `${nombre}\n${hoteles}${precio}\nClic para ver sus habitaciones`;
}

export default function MapaArgentina({ resumen, onProvinciaSelect }: MapaArgentinaProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onProvinciaSelect);
  const resumenRef = useRef(resumen);
  /** Vuelve a pintar las provincias con `resumenRef` (null hasta que el mapa termina de cargar). */
  const pintarRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    onSelectRef.current = onProvinciaSelect;
  }, [onProvinciaSelect]);

  // Los datos llegan después que el mapa (o cambian): se repinta sin recrearlo.
  useEffect(() => {
    resumenRef.current = resumen;
    pintarRef.current?.();
  }, [resumen]);

  useEffect(() => {
    let root: any = null;
    let cancelado = false;

    const load = async () => {
      try {
        const am5 = await import("@amcharts/amcharts5");
        const am5map = await import("@amcharts/amcharts5/map");
        const geo = await import("@amcharts/amcharts5-geodata/argentinaHigh");
        const Animated = await import("@amcharts/amcharts5/themes/Animated");
        if (cancelado || !chartRef.current) return;

        root = am5.Root.new(chartRef.current);
        root.setThemes([Animated.default.new(root)]);

        const chart = root.container.children.push(
          am5map.MapChart.new(root, {
            panX: "none",
            panY: "none",
            wheelX: "none",
            wheelY: "none",
            projection: am5map.geoMercator(),
          })
        );

        const series = chart.series.push(am5map.MapPolygonSeries.new(root, { geoJSON: geo.default }));
        series.mapPolygons.template.setAll({ stroke: am5.color("#ffffff"), strokeWidth: 1 });
        series.mapPolygons.template.states.create("hover", { fillOpacity: 0.8 });

        const pintar = () => {
          const lista = resumenRef.current ?? [];
          const porId = new Map(lista.map((r) => [r.id, r]));
          const u = calcularUmbrales(Math.max(0, ...lista.map((r) => r.hoteles)));
          series.mapPolygons.each((poly: any) => {
            const ctx = poly.dataItem?.dataContext ?? {};
            const r = porId.get(ctx.id);
            const nombre = r?.nombre ?? ctx.name ?? "";
            poly.setAll({
              fill: am5.color(colorPara(r?.hoteles ?? 0, u)),
              tooltipText: textoTooltip(nombre, r),
              cursorOverStyle: r ? "pointer" : "default",
            });
          });
        };
        series.events.on("datavalidated", pintar);
        pintarRef.current = pintar;

        series.mapPolygons.template.events.on("click", (ev: any) => {
          const id: string | undefined = ev.target?.dataItem?.dataContext?.id;
          if (id && resumenRef.current?.some((r) => r.id === id)) onSelectRef.current(id);
        });
      } catch (e) {
        console.error("MapaArgentina error:", e);
      }
    };

    load();
    return () => {
      cancelado = true;
      pintarRef.current = null;
      root?.dispose();
    };
  }, []);

  return <div ref={chartRef} className="mapa-ar" aria-hidden="true" />;
}
