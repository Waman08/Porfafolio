/* ============================================
 * API Route: /api/prices
 * Proxy unificado de precios reales.
 * POST { items: [{ticker, tipo_activo}] }
 * Returns { precios: {ticker: {precio, cambio_24h, nombre}} }
 * ============================================ */
import { NextRequest, NextResponse } from 'next/server';
import { resolveToGeckoId, fetchCoinPrices, isContractAddress, resolveContract } from '@/lib/services/coingecko';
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

    // Separar por tipo
    const cryptoItems = body.items.filter(i => i.tipo_activo === 'crypto');
    const stockItems = body.items.filter(i => ['accion', 'etf', 'materia_prima'].includes(i.tipo_activo));

    const precios: Record<string, PriceResult> = {};

    // ── Crypto: CoinGecko ──────────────────────
    if (cryptoItems.length > 0) {
      // Resolver tickers a CoinGecko IDs
      const geckoMap: Record<string, string> = {}; // geckoId → originalTicker

      for (const item of cryptoItems) {
        const ticker = item.ticker.trim();

        // Check if it's a contract address
        if (isContractAddress(ticker)) {
          const resolved = await resolveContract(ticker);
          if (resolved) {
            geckoMap[resolved.id] = ticker;
            precios[ticker] = {
              precio: 0,
              cambio_24h: 0,
              nombre: resolved.name,
              ticker_resuelto: resolved.symbol,
              encontrado: false, // will be updated with price
            };
          } else {
            precios[ticker] = {
              precio: 0, cambio_24h: 0, nombre: ticker,
              ticker_resuelto: ticker, encontrado: false,
            };
          }
          continue;
        }

        const geckoId = await resolveToGeckoId(ticker);
        if (geckoId) {
          geckoMap[geckoId] = ticker;
        } else {
          precios[ticker] = {
            precio: 0, cambio_24h: 0, nombre: ticker,
            ticker_resuelto: ticker.toUpperCase(), encontrado: false,
          };
        }
      }

      // Fetch prices in batch
      const geckoIds = Object.keys(geckoMap);
      if (geckoIds.length > 0) {
        const priceData = await fetchCoinPrices(geckoIds);

        for (const [geckoId, originalTicker] of Object.entries(geckoMap)) {
          const p = priceData[geckoId];
          const existing = precios[originalTicker];
          if (p) {
            precios[originalTicker] = {
              precio: p.usd ?? 0,
              cambio_24h: Math.round((p.usd_24h_change ?? 0) * 100) / 100,
              nombre: existing?.nombre ?? geckoId,
              ticker_resuelto: existing?.ticker_resuelto ?? originalTicker.toUpperCase(),
              encontrado: true,
            };
          } else if (!existing?.encontrado) {
            precios[originalTicker] = {
              precio: 0, cambio_24h: 0, nombre: geckoId,
              ticker_resuelto: originalTicker.toUpperCase(), encontrado: false,
            };
          }
        }
      }
    }

    // ── Stocks/ETFs: Yahoo Finance ────────────
    if (stockItems.length > 0) {
      const tickers = stockItems.map(i => i.ticker.toUpperCase().trim());
      const yahooData = await fetchBatchStockPrices(tickers);

      for (const item of stockItems) {
        const t = item.ticker.toUpperCase().trim();
        const quote = yahooData[t];
        if (quote && quote.encontrado) {
          precios[item.ticker] = {
            precio: quote.precio,
            cambio_24h: quote.cambio_24h,
            nombre: quote.nombre,
            ticker_resuelto: t,
            encontrado: true,
          };
        } else {
          precios[item.ticker] = {
            precio: 0, cambio_24h: 0, nombre: t,
            ticker_resuelto: t, encontrado: false,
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
