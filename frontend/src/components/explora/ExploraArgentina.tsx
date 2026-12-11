import { useNavigate } from "react-router-dom";
import MapaArgentina from "./MapaArgentina";
import DestinoItem from "./DestinoItem";
import SectionHeader from "../ui/SectionHeader";
import Section from "../ui/Section";
import Alert from "../ui/Alert";
import { MAP_COLORS, rangosLeyenda, umbrales } from "./mapColors";
import { buscarHabitaciones } from "../../api/habitaciones";
import { useAsync } from "../../hooks/useAsync";
import { cargarProvincias, resumirPorProvincia, type ResumenProvincia } from "../../util/provincias";

const CANTIDAD_DESTINOS = 5;

/** Hoteles y precio "desde" por provincia, a partir de las habitaciones disponibles de reservas-svc. */
async function cargarResumen(signal: AbortSignal): Promise<ResumenProvincia[]> {
  const [habitaciones, provincias] = await Promise.all([buscarHabitaciones({}, signal), cargarProvincias()]);
  return resumirPorProvincia(habitaciones, provincias);
}

export default function ExploraArgentina() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(cargarResumen, []);

  const verProvincia = (id: string) => navigate(`/buscar?provincia=${encodeURIComponent(id)}`);
  const leyenda = rangosLeyenda(umbrales(Math.max(0, ...(data ?? []).map((r) => r.hoteles))));

  return (
    <Section className="explora" containerClassName="explora__container">
      <SectionHeader
        className="explora__header"
        titleClassName="explora__title rarn-typography-h6"
        subtitleClassName="explora__subtitle rarn-typography-p"
        title="Explora destinos en Argentina"
        subtitle="Hacé clic en una provincia para ver sus habitaciones disponibles"
      />

      <div className="explora__card rarn-card rarn-card--hoverable">
        <div className="explora__grid">
          <div className="explora__map">
            <div className="explora__legend" aria-label="Hoteles por provincia">
              <span className="explora__legend-title">Hoteles:</span>
              {leyenda.map((l) => (
                <span key={l.texto} className="explora__legend-item">
                  <span className="explora__dot" style={{ backgroundColor: l.color }} />
                  <span>{l.texto}</span>
                </span>
              ))}
              <span className="explora__legend-item">
                <span className="explora__dot" style={{ backgroundColor: MAP_COLORS.off }} />
                <span>Sin hoteles</span>
              </span>
            </div>

            <div className="explora__mapbox">
              <MapaArgentina resumen={data} onProvinciaSelect={verProvincia} />
            </div>
          </div>

          <aside className="explora__list">
            <h3 className="explora__list-title rarn-typography-h6">Destinos populares</h3>

            {loading && <p className="rarn-empty">Cargando destinos...</p>}

            {error && (
              <Alert kind="error">
                {error}{" "}
                <button type="button" className="rarn-link" onClick={reload}>
                  Reintentar
                </button>
              </Alert>
            )}

            {!loading && !error && data?.length === 0 && (
              <p className="rarn-empty">Todavía no hay habitaciones disponibles.</p>
            )}

            {data && data.length > 0 && (
              <ul className="explora__items">
                {data.slice(0, CANTIDAD_DESTINOS).map((d) => (
                  <DestinoItem key={d.id} destino={d} onClick={() => verProvincia(d.id)} />
                ))}
              </ul>
            )}

            <button
              type="button"
              className="explora__cta rarn-btn rarn-btn--primary rarn-btn--lg"
              onClick={() => navigate("/buscar")}
            >
              Ver todas las habitaciones
            </button>
          </aside>
        </div>
      </div>
    </Section>
  );
}
