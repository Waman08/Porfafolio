/* ============================================
 * Utilidades de formateo para datos financieros
 * ============================================ */

/**
 * Formatea un número como valor monetario USD.
 * @example formatCurrency(1234.56) → "$1,234.56"
 */
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Formatea un número como porcentaje con signo.
 * @example formatPercentage(5.23) → "+5.23%"
 * @example formatPercentage(-2.1) → "-2.10%"
 */
export function formatPercentage(value: number): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

/**
 * Formatea un número con separadores de miles.
 * @example formatNumber(1234567.89, 4) → "1,234,567.8900"
 */
export function formatNumber(value: number, decimals: number = 2): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Devuelve la etiqueta legible para un tipo de activo.
 */
export function labelTipoActivo(tipo: string): string {
  const labels: Record<string, string> = {
    crypto: 'Crypto',
    accion: 'Acción',
    etf: 'ETF',
    materia_prima: 'Commodity',
  };
  return labels[tipo] ?? tipo;
}
