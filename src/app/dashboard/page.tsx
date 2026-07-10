/* ============================================
 * Dashboard Principal — Analizador de Cartera
 *
 * Layout de 3 secciones:
 * 1. Header con métricas resumen + logout
 * 2. Main: Formulario + Tabla de posiciones
 * 3. Sidebar: Panel de Análisis de IA
 * ============================================ */
'use client';

import { useMemo } from 'react';
import { usePortfolio } from '@/hooks/usePortfolio';
import AddAssetForm from '@/components/portfolio/AddAssetForm';
import PortfolioTable from '@/components/portfolio/PortfolioTable';
import PortfolioCharts from '@/components/portfolio/PortfolioCharts';
import AIAnalysisPanel from '@/components/analysis/AIAnalysisPanel';
import { formatCurrency, formatPercentage } from '@/lib/utils/formatting';
import { signOutAction } from '@/app/login/actions';

export default function DashboardPage() {
  const {
    posiciones,
    agregarActivo,
    eliminarActivo,
    refrescarPrecios,
    resumen,
    isLoading,
    error,
  } = usePortfolio();



  return (
    <div className="dashboard-layout">
      {/* ─────────────────────────────────────────────
       * HEADER: Identidad + Métricas + Logout
       * ───────────────────────────────────────────── */}
      <header className="dashboard-header">
        <div className="header-brand">
          <h1 className="header-title">
            <span className="header-icon">◇</span>
            Analizador de Cartera
          </h1>
          <p className="header-subtitle">Trasfondo Integral de Mercado</p>
        </div>

        <div className="header-actions">
          <div className="summary-grid">
            {/* Valor total */}
            <div className="summary-item">
              <div className="label">Valor Total</div>
              <div className="value">
                {isLoading ? '—' : formatCurrency(resumen.valorTotal)}
              </div>
            </div>

            {/* Total de activos */}
            <div className="summary-item">
              <div className="label">Posiciones</div>
              <div className="value">
                {isLoading ? '—' : resumen.totalActivos}
              </div>
            </div>

            {/* Cambio promedio 24h */}
            <div className="summary-item">
              <div className="label">Cambio 24h (avg)</div>
              <div className={`value ${resumen.cambioPromedio >= 0 ? 'positive' : 'negative'}`}>
                {isLoading ? '—' : formatPercentage(resumen.cambioPromedio)}
              </div>
            </div>
          </div>

          <div className="header-buttons">
            <button
              className="btn-refresh"
              onClick={refrescarPrecios}
              disabled={isLoading}
              title="Refrescar precios"
            >
              ⟳ Precios
            </button>
            <form action={signOutAction}>
              <button
                type="submit"
                className="btn-logout"
                title="Cerrar sesión"
              >
                ⏻ Salir
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* ─────────────────────────────────────────────
       * MAIN CONTENT: Formulario + Tabla
       * ───────────────────────────────────────────── */}
      <main className="main-content">
        <AddAssetForm onSubmit={agregarActivo} />

        {/* Error global */}
        {error && (
          <div className="card" style={{ borderColor: 'var(--accent-red)' }}>
            <div className="form-message form-message-error">
              <span className="form-message-icon">⚠</span>
              {error}
            </div>
          </div>
        )}

        {/* Loading state */}
        {isLoading ? (
          <div className="card">
            <div className="loading-state">
              <div className="loading-spinner" />
              <p>Cargando portafolio...</p>
            </div>
          </div>
        ) : (
          <>
            <PortfolioCharts posiciones={posiciones} />
            <PortfolioTable posiciones={posiciones} onEliminar={eliminarActivo} />
          </>
        )}
      </main>

      {/* ─────────────────────────────────────────────
       * SIDEBAR: Panel de Análisis de IA
       * ───────────────────────────────────────────── */}
      <aside className="sidebar">
        <AIAnalysisPanel posiciones={posiciones} />
      </aside>
    </div>
  );
}
