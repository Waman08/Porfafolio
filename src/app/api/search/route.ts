/* ============================================
 * API Route: /api/search
 * Busca activos por nombre, símbolo o contrato.
 * GET /api/search?q=bitcoin&type=crypto
 * ============================================ */
import { NextRequest, NextResponse } from 'next/server';
import {
  searchCoins,
  isContractAddress,
  resolveContract,
} from '@/lib/services/coingecko';
import { searchStocks } from '@/lib/services/yahoo';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q')?.trim() ?? '';
    const type = searchParams.get('type') ?? 'all'; // 'crypto', 'stock', 'etf', 'all'

    if (!query || query.length < 1) {
      return NextResponse.json({ resultados: [] });
    }

    let resultados: Array<{
      ticker: string;
      nombre: string;
      tipo_activo: string;
      market_cap_rank?: number | null;
    }> = [];

    // ── Contract address detection ────────────
    if (isContractAddress(query)) {
      const platforms = ['ethereum', 'binance-smart-chain', 'polygon-pos', 'avalanche', 'arbitrum-one'];
      for (const platform of platforms) {
        const resolved = await resolveContract(query, platform);
        if (resolved) {
          resultados.push({
            ticker: resolved.symbol.toUpperCase(),
            nombre: `${resolved.name} (${platform})`,
            tipo_activo: 'crypto',
          });
          break;
        }
      }
      return NextResponse.json({ resultados });
    }

    // ── Parallel Search ────────────────────────
    const promises: Promise<any>[] = [];

    if (type === 'crypto' || type === 'all') {
      promises.push(
        searchCoins(query).then(coins => {
          return coins.slice(0, 10).map(coin => ({
            ticker: coin.symbol.toUpperCase(),
            nombre: coin.name,
            tipo_activo: 'crypto',
            market_cap_rank: coin.market_cap_rank,
          }));
        })
      );
    } else {
      promises.push(Promise.resolve([]));
    }

    if (type === 'stock' || type === 'etf' || type === 'all') {
      promises.push(
        searchStocks(query).then(stocks => {
          return stocks.slice(0, 10).map(stock => ({
            ticker: stock.ticker,
            nombre: stock.nombre,
            tipo_activo: stock.tipo_activo,
            market_cap_rank: 999999, // Fallback rank for sorting
          }));
        })
      );
    } else {
      promises.push(Promise.resolve([]));
    }

    const [cryptoResults, stockResults] = await Promise.all(promises);

    // Merge results
    resultados = [...cryptoResults, ...stockResults];

    // ── Smart Sorting (Kaizen) ────────────────
    const queryUpper = query.toUpperCase();
    
    resultados.sort((a, b) => {
      // 1. Exact ticker match always comes first (e.g. typing "AAPL" puts AAPL stock at #1)
      const aExact = a.ticker.toUpperCase() === queryUpper;
      const bExact = b.ticker.toUpperCase() === queryUpper;
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;

      // 2. Exact name match comes second (e.g. typing "Apple" puts Apple Inc at top)
      const aNameExact = a.nombre.toUpperCase() === queryUpper;
      const bNameExact = b.nombre.toUpperCase() === queryUpper;
      if (aNameExact && !bNameExact) return -1;
      if (!aNameExact && bNameExact) return 1;

      // 3. For crypto vs stock, if it's a known stock ticker like AAPL, Yahoo returns it first.
      // We rely on Market Cap Rank for crypto to push shitcoins down
      const aRank = a.market_cap_rank ?? 999999;
      const bRank = b.market_cap_rank ?? 999999;
      return aRank - bRank;
    });

    // Deduplicate tickers just in case Yahoo and CoinGecko return the same ticker string but different assets
    // We allow same ticker if they are different types (e.g. ETH stock vs ETH crypto)
    const uniqueMap = new Map();
    const finalResults = [];
    for (const r of resultados) {
      const key = `${r.ticker}-${r.tipo_activo}`;
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, true);
        finalResults.push(r);
      }
    }

    return NextResponse.json({ resultados: finalResults.slice(0, 15) }); // Return top 15
  } catch (error) {
    console.error('[Search API] Error:', error);
    return NextResponse.json(
      { error: 'Error en la búsqueda' },
      { status: 500 }
    );
  }
}
