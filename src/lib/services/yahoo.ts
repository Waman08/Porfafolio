/* ============================================
 * Servicio: Yahoo Finance (Unofficial)
 * Precios de acciones y ETFs en tiempo real.
 * Solo server-side (evita CORS).
 * ============================================ */

const BASE_URL = 'https://query1.finance.yahoo.com';
const QUERY2_URL = 'https://query2.finance.yahoo.com';

export interface YahooQuote {
  precio: number;
  cambio_24h: number; // porcentaje
  moneda: string;
  nombre: string;
  encontrado: boolean;
}

export interface YahooSearchResult {
  ticker: string;
  nombre: string;
  tipo_activo: 'accion' | 'etf';
}

/**
 * Obtiene el precio actual de un ticker de acción o ETF.
 */
export async function fetchStockPrice(ticker: string): Promise<YahooQuote> {
  const NOT_FOUND: YahooQuote = {
    precio: 0,
    cambio_24h: 0,
    moneda: 'USD',
    nombre: ticker,
    encontrado: false,
  };

  try {
    const url = `${BASE_URL}/v8/finance/chart/${encodeURIComponent(ticker.toUpperCase())}?interval=1d&range=2d&includePrePost=false`;
    const res = await fetch(url, {
      cache: 'no-store',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    if (!res.ok) return NOT_FOUND;

    const data = await res.json();
    const result = data?.chart?.result?.[0];
    if (!result) return NOT_FOUND;

    const meta = result.meta;
    const currentPrice = meta?.regularMarketPrice ?? 0;
    const previousClose = meta?.chartPreviousClose ?? meta?.previousClose ?? currentPrice;
    const change = previousClose > 0
      ? ((currentPrice - previousClose) / previousClose) * 100
      : 0;

    return {
      precio: currentPrice,
      cambio_24h: Math.round(change * 100) / 100,
      moneda: meta?.currency ?? 'USD',
      nombre: meta?.shortName ?? meta?.symbol ?? ticker,
      encontrado: currentPrice > 0,
    };
  } catch (error) {
    console.error(`[Yahoo] Error fetching ${ticker}:`, error);
    return NOT_FOUND;
  }
}

/**
 * Obtiene precios para múltiples tickers en paralelo.
 */
export async function fetchBatchStockPrices(
  tickers: string[]
): Promise<Record<string, YahooQuote>> {
  const results: Record<string, YahooQuote> = {};
  
  const batchSize = 5;
  for (let i = 0; i < tickers.length; i += batchSize) {
    const batch = tickers.slice(i, i + batchSize);
    const promises = batch.map(async (ticker) => {
      const quote = await fetchStockPrice(ticker);
      results[ticker.toUpperCase()] = quote;
    });
    await Promise.all(promises);
  }

  return results;
}

/**
 * Busca acciones y ETFs por nombre o ticker.
 */
export async function searchStocks(query: string): Promise<YahooSearchResult[]> {
  try {
    const url = `${QUERY2_URL}/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=6&newsCount=0`;
    const res = await fetch(url, {
      cache: 'no-store',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    if (!res.ok) return [];

    const data = await res.json();
    const quotes = data?.quotes || [];
    
    return quotes
      .filter((q: any) => q.quoteType === 'EQUITY' || q.quoteType === 'ETF' || q.quoteType === 'CRYPTOCURRENCY')
      // Filtramos para evitar derivativos muy raros, idealmente exchanges principales
      .map((q: any) => ({
        ticker: q.symbol,
        nombre: q.shortname || q.longname || q.symbol,
        tipo_activo: q.quoteType === 'ETF' ? 'etf' : q.quoteType === 'CRYPTOCURRENCY' ? 'crypto' : 'accion',
      }));
  } catch (error) {
    console.error(`[Yahoo] Error searching ${query}:`, error);
    return [];
  }
}

export async function tickerExists(ticker: string): Promise<boolean> {
  const quote = await fetchStockPrice(ticker);
  return quote.encontrado;
}
