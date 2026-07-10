/* ============================================
 * Componente: PortfolioTable
 * Tabla central mostrando las posiciones de la cartera
 * con indicadores de color para cambios positivos/negativos.
 * ============================================ */
'use client';

import type { PosicionCartera } from '@/lib/types/database';
import { formatCurrency, formatPercentage, formatNumber, labelTipoActivo } from '@/lib/utils/formatting';

interface PortfolioTableProps {
  posiciones: PosicionCartera[];
  onEliminar: (id: string) => void;
}

export default function PortfolioTable({ posiciones, onEliminar }: PortfolioTableProps) {
  if (posiciones.length === 0) {
    return (
      <div className="card">
        <div className="card-header">
          <h2>Posiciones de Cartera</h2>
          <span className="card-badge">0 activos</span>
        </div>
        <div className="empty-state">
          <div className="empty-state-icon">◇</div>
          <p>No hay posiciones en la cartera.</p>
          <p>Agrega tu primer activo usando el formulario superior.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2>Posiciones de Cartera</h2>
        <span className="card-badge">{posiciones.length} activos</span>
      </div>
      <div className="table-wrapper">
        <table className="portfolio-table">
          <thead>
            <tr>
              <th>Ticker</th>
              <th>Tipo</th>
              <th style={{ textAlign: 'right' }}>Cantidad</th>
              <th style={{ textAlign: 'right' }}>Precio</th>
              <th style={{ textAlign: 'right' }}>Valor Total</th>
              <th style={{ textAlign: 'right' }}>24h</th>
              <th style={{ textAlign: 'center', width: '48px' }}></th>
            </tr>
          </thead>
          <tbody>
            {posiciones.map((pos) => (
              <tr key={pos.id}>
                {/* Ticker */}
                <td className="ticker-cell">{pos.ticker}</td>

                {/* Tipo de activo con badge */}
                <td>
                  <span className={`type-badge ${pos.tipo_activo}`}>
                    {labelTipoActivo(pos.tipo_activo)}
                  </span>
                </td>

                {/* Cantidad */}
                <td style={{ textAlign: 'right' }}>
                  {formatNumber(pos.cantidad, pos.tipo_activo === 'crypto' ? 4 : 2)}
                </td>

                {/* Precio unitario */}
                <td style={{ textAlign: 'right' }}>
                  {formatCurrency(pos.precio)}
                </td>

                {/* Valor total */}
                <td style={{ textAlign: 'right', fontWeight: 600 }}>
                  {formatCurrency(pos.valor_total)}
                </td>

                {/* Cambio 24h */}
                <td
                  style={{ textAlign: 'right' }}
                  className={pos.cambio_24h >= 0 ? 'value-positive' : 'value-negative'}
                >
                  {formatPercentage(pos.cambio_24h)}
                </td>

                {/* Botón eliminar */}
                <td style={{ textAlign: 'center' }}>
                  <button
                    className="btn-icon"
                    onClick={() => onEliminar(pos.id)}
                    title={`Eliminar ${pos.ticker}`}
                    aria-label={`Eliminar ${pos.ticker} del portafolio`}
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
