import { useEffect, useId, useMemo, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { CalendarIcon } from "@heroicons/react/24/outline";
import { fechaDeIso, formatFechaCorta, formatFechaLarga, isoDeFecha, nochesEntre, todayISO } from "../../util/date";

type Campo = "checkIn" | "checkOut";

interface DateRangePickerProps {
  /** Fechas YYYY-MM-DD ("" = sin fecha). */
  checkIn: string;
  checkOut: string;
  onChange: (checkIn: string, checkOut: string) => void;
  /** Primer día elegible (YYYY-MM-DD). Por defecto, hoy. */
  min?: string;
  /** "fila": dos meses (buscador); "compacto": un mes y el calendario al ancho del contenedor (columna angosta). */
  variante?: "fila" | "compacto";
  errores?: { checkIn?: string; checkOut?: string };
  className?: string;
}

const primeroDelMes = (iso: string) => `${iso.slice(0, 7)}-01`;

/** Dos meses en pantallas medianas en adelante, uno en mobile. */
function useEsAncho(): boolean {
  const consulta = "(min-width: 768px)";
  const [ancho, setAncho] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(consulta).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(consulta);
    if (!mq) return;
    const onChange = () => setAncho(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return ancho;
}

/**
 * Check-in / check-out con calendario (react-day-picker, en español). El `<input type="date">`
 * nativo no se puede estilizar y muestra el formato del sistema (mm/dd/yyyy).
 * Primer clic = llegada, segundo = salida; un día anterior a la llegada la reemplaza.
 */
export default function DateRangePicker({
  checkIn,
  checkOut,
  onChange,
  min,
  variante = "fila",
  errores,
  className = "",
}: DateRangePickerProps) {
  const hoy = useMemo(() => todayISO(), []);
  const minimo = min ?? hoy;
  const id = useId();
  const ancho = useEsAncho();
  const raizRef = useRef<HTMLDivElement>(null);
  const triggerRefs = useRef<Record<Campo, HTMLButtonElement | null>>({ checkIn: null, checkOut: null });

  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState<Campo>("checkIn");
  const [mes, setMes] = useState(primeroDelMes(checkIn || minimo));
  const [hover, setHover] = useState<string | null>(null);

  const abrir = (campo: Campo) => {
    const editar = campo === "checkOut" && !checkIn ? "checkIn" : campo;
    setEditando(editar);
    setMes(primeroDelMes((editar === "checkOut" ? checkOut || checkIn : checkIn) || minimo));
    setAbierto(true);
  };

  const cerrar = (devolverFocoA?: Campo) => {
    setAbierto(false);
    setHover(null);
    if (devolverFocoA) triggerRefs.current[devolverFocoA]?.focus();
  };

  // Clic afuera cierra
  useEffect(() => {
    if (!abierto) return;
    const onDown = (e: MouseEvent) => {
      if (raizRef.current && !raizRef.current.contains(e.target as Node)) cerrar();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [abierto]);

  const elegir = (dia: string) => {
    if (editando === "checkOut" && checkIn && dia > checkIn) {
      onChange(checkIn, dia);
      cerrar("checkOut");
      return;
    }
    // Nueva llegada: si se estaba cambiando la llegada y la salida sigue siendo posterior, se conserva
    const conservarSalida = editando === "checkIn" && !!checkOut && dia < checkOut;
    onChange(dia, conservarSalida ? checkOut : "");
    if (conservarSalida) cerrar("checkIn");
    else setEditando("checkOut");
  };

  // Rango visible: el elegido o, mientras se elige la salida, hasta el día bajo el mouse
  const fin = checkOut || (editando === "checkOut" && checkIn && hover && hover > checkIn ? hover : "");
  const noches = nochesEntre(checkIn, checkOut);
  const modifiers = {
    inicio: checkIn ? fechaDeIso(checkIn) : [],
    fin: fin ? fechaDeIso(fin) : [],
    conRango: checkIn && fin ? fechaDeIso(checkIn) : [],
    enRango: checkIn && fin ? { after: fechaDeIso(checkIn), before: fechaDeIso(fin) } : [],
  };

  const trigger = (campo: Campo, label: string) => {
    const valor = campo === "checkIn" ? checkIn : checkOut;
    const triggerId = `${id}-${campo}`;
    return (
      <div className="rarn-field">
        <label className="rarn-label" htmlFor={triggerId}>
          {label}
        </label>
        <div className="rarn-input-icon">
          <span className="rarn-input-icon__icon" aria-hidden>
            <CalendarIcon className="rarn-input-icon__svg h-5 w-5" />
          </span>
          <button
            id={triggerId}
            ref={(el) => {
              triggerRefs.current[campo] = el;
            }}
            type="button"
            className={`rarn-input rarn-input-icon__control rarn-daterange__trigger${
              abierto && editando === campo ? " is-activo" : ""
            }${valor ? "" : " is-vacio"}`}
            aria-haspopup="dialog"
            aria-expanded={abierto && editando === campo}
            aria-describedby={`${triggerId}-valor`}
            onClick={() => (abierto && editando === campo ? cerrar() : abrir(campo))}
          >
            <span id={`${triggerId}-valor`}>{valor ? formatFechaCorta(valor) : "Agregá fecha"}</span>
          </button>
        </div>
        {/* Mientras se elige no se muestran (p. ej. "falta el check-out" justo después de elegir la llegada) */}
        {!abierto && errores?.[campo] && <p className="rarn-form-error">{errores[campo]}</p>}
      </div>
    );
  };

  return (
    <div ref={raizRef} className={`rarn-daterange rarn-daterange--${variante} ${className}`}>
      <div className="rarn-daterange__campos">
        {trigger("checkIn", "Check-in")}
        {trigger("checkOut", "Check-out")}
      </div>

      {abierto && (
        <div
          className="rarn-daterange__popover"
          role="dialog"
          aria-label={editando === "checkIn" ? "Elegí la fecha de check-in" : "Elegí la fecha de check-out"}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              cerrar(editando);
            }
          }}
        >
          <DayPicker
            locale={es}
            weekStartsOn={1}
            autoFocus
            numberOfMonths={variante === "fila" && ancho ? 2 : 1}
            month={fechaDeIso(mes)}
            onMonthChange={(d) => setMes(isoDeFecha(new Date(d.getFullYear(), d.getMonth(), 1)))}
            startMonth={fechaDeIso(primeroDelMes(minimo))}
            disabled={{ before: fechaDeIso(minimo) }}
            modifiers={modifiers}
            modifiersClassNames={{ inicio: "is-inicio", fin: "is-fin", conRango: "con-rango", enRango: "is-en-rango" }}
            onDayClick={(d, m) => !m.disabled && elegir(isoDeFecha(d))}
            onDayMouseEnter={(d) => setHover(isoDeFecha(d))}
            onDayMouseLeave={() => setHover(null)}
            labels={{
              labelDayButton: (d) => formatFechaLarga(isoDeFecha(d)),
              labelPrevious: () => "Mes anterior",
              labelNext: () => "Mes siguiente",
            }}
            classNames={{
              root: "rarn-cal",
              months: "rarn-cal__meses",
              month: "rarn-cal__mes",
              month_caption: "rarn-cal__titulo",
              caption_label: "rarn-cal__titulo-texto",
              nav: "rarn-cal__nav",
              button_previous: "rarn-cal__nav-btn",
              button_next: "rarn-cal__nav-btn",
              chevron: "rarn-cal__chevron",
              month_grid: "rarn-cal__grilla",
              weekdays: "rarn-cal__semana-dias",
              weekday: "rarn-cal__dow",
              week: "rarn-cal__semana",
              day: "rarn-cal__celda",
              day_button: "rarn-cal__dia",
              disabled: "is-deshabilitado",
              today: "is-hoy",
              outside: "is-fuera",
              hidden: "is-oculto",
              focused: "is-foco",
            }}
          />

          <div className="rarn-daterange__pie">
            <p className="rarn-daterange__resumen" aria-live="polite">
              {noches > 0
                ? `${noches} noche${noches === 1 ? "" : "s"} · ${formatFechaCorta(checkIn)} → ${formatFechaCorta(checkOut)}`
                : editando === "checkIn"
                  ? "Elegí el día de llegada"
                  : "Elegí el día de salida"}
            </p>
            <div className="rarn-daterange__acciones">
              <button
                type="button"
                className="rarn-daterange__borrar"
                disabled={!checkIn && !checkOut}
                onClick={() => {
                  onChange("", "");
                  setEditando("checkIn");
                }}
              >
                Borrar
              </button>
              <button type="button" className="rarn-daterange__listo" onClick={() => cerrar(editando)}>
                Listo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
