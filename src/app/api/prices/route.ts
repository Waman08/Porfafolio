/* ============================================
 * API Route: /api/prices
 * Proxy unificado de precios reales.
 * POST { items: [{ticker, tipo_activo}] }
 * Returns { precios: {ticker: {precio, cambio_24h, nombre}} }
 * ============================================ */
import { NextRequest, NextResponse } from 'next/server';
import { fetchBatchStockPrices } from '@/lib/services/yahoo';

interface PriceRequest {
  items: Array<{
    ticker: string;
    tipo_activo: 'crypto' | 'accion' | 'etf' | 'materia_prima';
  }>;
}

interface PriceResult {
  precio: number;
  cambio_24h: number;
  nombre: string;
  ticker_resuelto: string;
  encontrado: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const body: PriceRequest = await request.json();

    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: 'Se requiere un array de items no vacío' },
        { status: 400 }
      );
    }

    const precios: Record<string, PriceResult> = {};
    const tickersParaYahoo: string[] = [];
    
    // Mapeo inverso para saber qué ticker original corresponde a qué ticker de Yahoo
    const reverseMap: Record<string, { ticker: string; tipo_activo: string }> = {};

    for (const item of body.items) {
      let yahooTicker = item.ticker.toUpperCase().trim();
      
      if (item.tipo_activo === 'crypto') {
        // A Yahoo Finance se le piden las cryptos con sufijo -USD (ej: BTC-USD)
        // Solo agregamos -USD si no lo tiene ya.
        if (!yahooTicker.endsWith('-USD')) {
          yahooTicker = `${yahooTicker}-USD`;
        }
      }

      tickersParaYahoo.push(yahooTicker);
      reverseMap[yahooTicker] = item;
    }

    if (tickersParaYahoo.length > 0) {
      const yahooData = await fetchBatchStockPrices(tickersParaYahoo);

      for (const yahooTicker of tickersParaYahoo) {
        const item = reverseMap[yahooTicker];
        const quote = yahooData[yahooTicker];

        if (quote && quote.encontrado) {
          precios[item.ticker] = {
            precio: quote.precio,
            cambio_24h: quote.cambio_24h,
            nombre: quote.nombre.replace(' USD', ''), // Limpiamos el nombre si dice "Bitcoin USD"
            ticker_resuelto: item.ticker.toUpperCase(),
            encontrado: true,
          };
        } else {
          precios[item.ticker] = {
            precio: 0, 
            cambio_24h: 0, 
            nombre: item.ticker.toUpperCase(),
            ticker_resuelto: item.ticker.toUpperCase(), 
            encontrado: false,
          };
        }
      }
    }

    return NextResponse.json({ precios, timestamp: new Date().toISOString() });
  } catch (error) {
    console.error('[Prices API] Error:', error);
    return NextResponse.json(
      { error: 'Error al obtener precios' },
      { status: 500 }
    );
  }
}
