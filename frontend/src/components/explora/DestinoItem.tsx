import type { ResumenProvincia } from "../../util/provincias";
import { formatCurrencyARS } from "../../util/format";

interface DestinoItemProps {
  destino: ResumenProvincia;
  onClick: () => void;
}

export default function DestinoItem({ destino, onClick }: DestinoItemProps) {
  const { nombre, hoteles, precioDesde } = destino;
  return (
    <li>
      <button type="button" className="explora__item" onClick={onClick}>
        <span className="explora__item-info">
          <span className="explora__item-name rarn-typography-h6">{nombre}</span>
          <span className="explora__item-meta">
            {hoteles} {hoteles === 1 ? "hotel disponible" : "hoteles disponibles"}
          </span>
        </span>
        {precioDesde !== undefined && (
          <span className="explora__item-price">
            <span className="explora__price rarn-typography-h6">Desde {formatCurrencyARS(precioDesde)}</span>
            <span className="explora__pernight">por noche</span>
          </span>
        )}
      </button>
    </li>
  );
}
