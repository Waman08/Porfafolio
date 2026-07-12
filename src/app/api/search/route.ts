/* ============================================
 * API Route: /api/search
 * Busca activos por nombre, símbolo o contrato.
 * GET /api/search?q=bitcoin&type=crypto
 * ============================================ */
import { NextRequest, NextResponse } from 'next/server';
import { searchStocks } from '@/lib/services/yahoo';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q')?.trim() ?? '';

    if (!query || query.length < 1) {
      return NextResponse.json({ resultados: [] });
    }

    // Buscamos todo en Yahoo Finance (Acciones, ETFs, Criptomonedas)
    let resultados = await searchStocks(query);

    // ── Smart Sorting (Kaizen) ────────────────
    const queryUpper = query.toUpperCase();
    
    resultados.sort((a, b) => {
      // 1. Exact ticker match always comes first
      const aExact = a.ticker.toUpperCase() === queryUpper;
      const bExact = b.ticker.toUpperCase() === queryUpper;
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;

      // 2. Exact name match comes second
      const aNameExact = a.nombre.toUpperCase() === queryUpper;
      const bNameExact = b.nombre.toUpperCase() === queryUpper;
      if (aNameExact && !bNameExact) return -1;
      if (!aNameExact && bNameExact) return 1;

      return 0;
    });

    // Deduplicate tickers
    const uniqueMap = new Map();
    const finalResults = [];
    for (const r of resultados) {
      const key = `${r.ticker}-${r.tipo_activo}`;
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, true);
        finalResults.push(r);
      }
    }

    return NextResponse.json({ resultados: finalResults.slice(0, 15) });
  } catch (error) {
    console.error('[Search API] Error:', error);
    return NextResponse.json(
      { error: 'Error en la búsqueda' },
      { status: 500 }
    );
  }
}
