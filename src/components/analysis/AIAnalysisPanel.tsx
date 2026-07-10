/* ============================================
 * Componente: AIAnalysisPanel
 * Panel lateral derecho para el análisis cualitativo
 * generado por IA sobre el trasfondo del mercado.
 * Renderiza el Markdown generado por Gemini.
 * ============================================ */
'use client';

import { useState, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import type { PosicionCartera } from '@/lib/types/database';
import { formatCurrency, formatPercentage } from '@/lib/utils/formatting';

interface AIAnalysisPanelProps {
  posiciones: PosicionCartera[];
}

/** Formatea fecha en formato legible para es-AR */
function formatTimestamp(): string {
  return new Date().toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Mensaje de bienvenida inicial
const EMPTY_STATE = `
### Panel de Inteligencia Artificial

Genera un reporte cuantitativo de tu exposición de mercado.

- **Perspectiva Macro:** Análisis del contexto económico.
- **Análisis Fundamental:** Riesgo y concentración.
- **Recomendación:** Estrategia actuarial sugerida.

*Nota: Requiere agregar al menos un activo.*
`;

export default function AIAnalysisPanel({ posiciones }: AIAnalysisPanelProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [analisis, setAnalisis] = useState<string>(EMPTY_STATE);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hasPosiciones = posiciones.length > 0;
  
  // Extraemos tickers unicos solo para los tags visuales
  const tickersUnicos = [...new Set(posiciones.map(p => p.ticker))];

  const handleRefresh = useCallback(async () => {
    if (isRefreshing || !hasPosiciones) return;
    
    setIsRefreshing(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ posiciones }),
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Error de conexión con el motor de IA.');
      }
      
      setAnalisis(data.contenido);
      setLastUpdated(formatTimestamp());
    } catch (error: any) {
      console.error('[AIAnalysisPanel] Error:', error);
      setErrorMsg(error.message);
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, hasPosiciones, posiciones]);

  return (
    <div className="card analysis-panel">
      {/* Header del panel */}
      <div className="card-header">
        <h2>Análisis de Trasfondo — IA</h2>
        <button
          id="btn-refresh-analysis"
          className="btn-refresh"
          onClick={handleRefresh}
          disabled={isRefreshing || !hasPosiciones}
          title={hasPosiciones ? 'Solicitar análisis' : 'Agregue activos primero'}
        >
          {isRefreshing ? '⟳ Analizando...' : '⟳ Generar Reporte'}
        </button>
      </div>

      {/* Indicador de error */}
      {errorMsg && (
        <div className="form-message form-message-error" style={{ marginBottom: 16 }}>
          <span className="form-message-icon">✕</span>
          {errorMsg}
        </div>
      )}

      {/* Indicador de carga */}
      {isRefreshing && (
        <div className="analysis-loading" style={{ marginBottom: 16, textAlign: 'center' }}>
          <div className="loading-spinner" style={{ margin: '0 auto', width: 24, height: 24 }} />
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginTop: 8 }}>
            Evaluando exposición y correlaciones...
          </span>
        </div>
      )}

      {/* Contenido del análisis (Renderizado de Markdown) */}
      <div className={`analysis-content markdown-body ${isRefreshing ? 'analysis-dimmed' : ''}`}>
        <ReactMarkdown>{analisis}</ReactMarkdown>
      </div>

      {/* Metadatos */}
      <div className="analysis-meta">
        <span>{lastUpdated ? `Última actualización: ${lastUpdated}` : 'Esperando ejecución...'}</span>
        <span className="analysis-model" title="Google Gemini 2.5 Flash">Motor: Gemini Pro</span>
      </div>

      {/* Tickers analizados (solo visual, el AI lee el portfolio entero) */}
      {tickersUnicos.length > 0 && (
        <div className="analysis-tickers" style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-default)' }}>
          <span className="analysis-tickers-label" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginRight: 8 }}>Exposición evaluada:</span>
          <div className="analysis-tickers-list" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {tickersUnicos.map((t) => (
              <span key={t} className="type-badge" style={{ fontSize: '0.65rem' }}>{t}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
