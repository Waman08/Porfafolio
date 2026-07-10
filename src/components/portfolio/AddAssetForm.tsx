/* ============================================
 * Componente: AddAssetForm
 * Formulario para agregar nuevos activos a la cartera.
 * Incluye Autocompletado Preventivo (Kaizen) para
 * evitar desajustes entre Ticker y Tipo de Activo.
 * ============================================ */
'use client';

import { useState, useCallback, useEffect, useRef, type FormEvent } from 'react';
import type { TipoActivo } from '@/lib/types/database';
import type { ResultadoAgregar } from '@/hooks/usePortfolio';

interface AddAssetFormProps {
  onSubmit: (activo: {
    ticker: string;
    tipo_activo: TipoActivo;
    cantidad: number;
  }) => Promise<ResultadoAgregar>;
}

interface SearchResult {
  ticker: string;
  nombre: string;
  tipo_activo: TipoActivo;
}

const TIPOS_ACTIVO: { value: TipoActivo; label: string }[] = [
  { value: 'crypto', label: 'Criptomoneda' },
  { value: 'accion', label: 'Acción' },
  { value: 'etf', label: 'ETF' },
  { value: 'materia_prima', label: 'Materia Prima' },
];

export default function AddAssetForm({ onSubmit }: AddAssetFormProps) {
  const [ticker, setTicker] = useState('');
  const [tipoActivo, setTipoActivo] = useState<TipoActivo>('crypto');
  const [cantidad, setCantidad] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Estados de Autocompletado ---
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const clearMessages = useCallback(() => {
    setError(null);
    setSuccessMsg(null);
  }, []);

  // --- Lógica de Debounce y Búsqueda ---
  useEffect(() => {
    const term = ticker.trim();
    if (term.length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    const timerId = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}&type=all`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.resultados || []);
          setShowDropdown(true);
        }
      } catch (err) {
        console.error('Error al buscar activos:', err);
      } finally {
        setIsSearching(false);
      }
    }, 400); // 400ms debounce

    return () => clearTimeout(timerId);
  }, [ticker]);

  // Cierra el dropdown si se hace click afuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectResult = (result: SearchResult) => {
    setTicker(result.ticker);
    setTipoActivo(result.tipo_activo);
    setShowDropdown(false);
    clearMessages();
  };

  // --- Lógica del Formulario ---
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearMessages();
    setShowDropdown(false);

    const trimmedTicker = ticker.trim();
    if (!trimmedTicker) {
      setError('Ingresá un ticker o nombre de activo (ej: BTC, ethereum, AAPL).');
      return;
    }

    const parsedCantidad = parseFloat(cantidad);
    if (isNaN(parsedCantidad) || parsedCantidad <= 0) {
      setError('La cantidad debe ser un número mayor a 0.');
      return;
    }

    setIsSubmitting(true);

    try {
      const resultado = await onSubmit({
        ticker: trimmedTicker,
        tipo_activo: tipoActivo,
        cantidad: parsedCantidad,
      });

      if (!resultado.exito) {
        setError(resultado.error ?? 'Error desconocido al agregar el activo.');
        return;
      }

      // Éxito
      const tickerFinal = resultado.tickerResuelto ?? trimmedTicker.toUpperCase();
      setSuccessMsg(`${tickerFinal} agregado al portafolio.`);
      setTicker('');
      setCantidad('');

      setTimeout(() => setSuccessMsg(null), 3000);
    } catch {
      setError('Error de conexión. Intentá de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isValid = ticker.trim().length > 0 && parseFloat(cantidad) > 0;

  return (
    <div className="card" style={{ position: 'relative', zIndex: 50 }}>
      <div className="card-header">
        <h2>Agregar Posición</h2>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          {/* Ticker con Autocomplete */}
          <div className="form-group" ref={wrapperRef} style={{ position: 'relative', zIndex: 100 }}>
            <label htmlFor="input-ticker" className="form-label">
              Ticker / Nombre
            </label>
            <input
              id="input-ticker"
              type="text"
              className={`form-input ${error && !ticker.trim() ? 'form-input-error' : ''}`}
              placeholder="BTC, AAPL, SPY..."
              value={ticker}
              onChange={(e) => { 
                setTicker(e.target.value); 
                clearMessages(); 
              }}
              onFocus={() => {
                if (searchResults.length > 0) setShowDropdown(true);
              }}
              disabled={isSubmitting}
              autoComplete="off"
              spellCheck={false}
            />
            
            {/* Dropdown de Resultados */}
            {showDropdown && (searchResults.length > 0 || isSearching) && (
              <div className="autocomplete-dropdown">
                {isSearching ? (
                  <div className="autocomplete-item loading">Buscando...</div>
                ) : (
                  searchResults.map((result, idx) => (
                    <div 
                      key={`${result.ticker}-${idx}`} 
                      className="autocomplete-item"
                      onClick={() => handleSelectResult(result)}
                    >
                      <div className="ac-main">
                        <span className="ac-ticker">{result.ticker}</span>
                        <span className="ac-name">{result.nombre}</span>
                      </div>
                      <span className={`type-badge ${result.tipo_activo}`}>
                        {TIPOS_ACTIVO.find(t => t.value === result.tipo_activo)?.label || result.tipo_activo}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Tipo de activo (Se autocompleta, pero queda por si el usuario quiere forzarlo) */}
          <div className="form-group">
            <label htmlFor="select-tipo" className="form-label">
              Tipo de Activo
            </label>
            <select
              id="select-tipo"
              className="form-select"
              value={tipoActivo}
              onChange={(e) => { setTipoActivo(e.target.value as TipoActivo); clearMessages(); }}
              disabled={isSubmitting}
            >
              {TIPOS_ACTIVO.map((tipo) => (
                <option key={tipo.value} value={tipo.value}>
                  {tipo.label}
                </option>
              ))}
            </select>
          </div>

          {/* Cantidad */}
          <div className="form-group">
            <label htmlFor="input-cantidad" className="form-label">
              Cantidad
            </label>
            <input
              id="input-cantidad"
              type="number"
              className={`form-input ${error && (!cantidad || parseFloat(cantidad) <= 0) ? 'form-input-error' : ''}`}
              placeholder="0.00"
              value={cantidad}
              onChange={(e) => { setCantidad(e.target.value); clearMessages(); }}
              disabled={isSubmitting}
              min="0"
              step="any"
            />
          </div>
        </div>

        {/* Mensajes de error / éxito */}
        {error && (
          <div className="form-message form-message-error">
            <span className="form-message-icon">⚠</span>
            {error}
          </div>
        )}
        {successMsg && (
          <div className="form-message form-message-success">
            <span className="form-message-icon">✓</span>
            {successMsg}
          </div>
        )}

        <div className="form-actions">
          <button
            id="btn-agregar-activo"
            type="submit"
            className="btn-primary"
            disabled={!isValid || isSubmitting}
          >
            {isSubmitting ? '⏳ Verificando precio...' : '+ Agregar al Portafolio'}
          </button>
        </div>
      </form>
    </div>
  );
}
