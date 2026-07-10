/* ============================================
 * Servicio: CoinGecko API
 * Precios, búsqueda y resolución de contratos
 * para criptomonedas.
 * API pública: https://api.coingecko.com/api/v3
 * ============================================ */

const BASE_URL = 'https://api.coingecko.com/api/v3';
const CACHE_TTL = 5 * 60 * 1000; // 5 minutos

// ── Tipos ──────────────────────────────────────
export interface CoinListItem {
  id: string;       // 'bitcoin'
  symbol: string;   // 'btc'
  name: string;     // 'Bitcoin'
}

export interface CoinPrice {
  usd: number;
  usd_24h_change: number | null;
}

export interface CoinSearchResult {
  id: string;
  name: string;
  symbol: string;
  market_cap_rank: number | null;
  thumb: string;
}

// ── Cache en memoria ──────────────────────────
let coinListCache: CoinListItem[] | null = null;
let coinListTimestamp = 0;

/**
 * Obtiene la lista completa de monedas de CoinGecko.
 * Se cachea por 5 minutos para evitar rate-limiting.
 */
export async function getCoinList(): Promise<CoinListItem[]> {
  const now = Date.now();
  if (coinListCache && (now - coinListTimestamp) < CACHE_TTL) {
    return coinListCache;
  }

  try {
    const res = await fetch(`${BASE_URL}/coins/list`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) throw new Error(`CoinGecko coins/list: ${res.status}`);
    const data: CoinListItem[] = await res.json();
    coinListCache = data;
    coinListTimestamp = now;
    return data;
  } catch (error) {
    console.error('[CoinGecko] Error fetching coin list:', error);
    return coinListCache ?? [];
  }
}

/**
 * Resuelve un símbolo o nombre a un CoinGecko ID.
 * Ej: 'BTC' → 'bitcoin', 'ethereum' → 'ethereum'
 */
export async function resolveToGeckoId(query: string): Promise<string | null> {
  const coins = await getCoinList();
  const q = query.toLowerCase().trim();

  // Primero buscar por símbolo exacto
  // Priorizar por las monedas más conocidas (orden de la lista)
  const bySymbol = coins.filter(c => c.symbol.toLowerCase() === q);
  if (bySymbol.length > 0) {
    // Si hay múltiples con el mismo símbolo, priorizar el que tiene ID más corto (generalmente el principal)
    bySymbol.sort((a, b) => a.id.length - b.id.length);
    return bySymbol[0].id;
  }

  // Luego buscar por ID exacto
  const byId = coins.find(c => c.id.toLowerCase() === q);
  if (byId) return byId.id;

  // Luego buscar por nombre exacto
  const byName = coins.find(c => c.name.toLowerCase() === q);
  if (byName) return byName.id;

  return null;
}

/**
 * Obtiene precios batch para múltiples IDs de CoinGecko.
 * Máximo ~250 IDs por request.
 */
export async function fetchCoinPrices(
  geckoIds: string[]
): Promise<Record<string, CoinPrice>> {
  if (geckoIds.length === 0) return {};

  try {
    const ids = geckoIds.join(',');
    const res = await fetch(
      `${BASE_URL}/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`,
      { cache: 'no-store' }
    );
    if (!res.ok) throw new Error(`CoinGecko prices: ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error('[CoinGecko] Error fetching prices:', error);
    return {};
  }
}

/**
 * Busca criptomonedas por query (nombre, símbolo, etc.)
 */
export async function searchCoins(query: string): Promise<CoinSearchResult[]> {
  try {
    const res = await fetch(
      `${BASE_URL}/search?query=${encodeURIComponent(query)}`,
      { cache: 'no-store' }
    );
    if (!res.ok) throw new Error(`CoinGecko search: ${res.status}`);
    const data = await res.json();
    return (data.coins ?? []).slice(0, 20);
  } catch (error) {
    console.error('[CoinGecko] Error searching:', error);
    return [];
  }
}

/**
 * Intenta resolver un contrato inteligente a una moneda.
 * Soporta Ethereum (ERC-20), BSC (BEP-20), Polygon, etc.
 */
export async function resolveContract(
  contractAddress: string,
  platform: string = 'ethereum'
): Promise<{ id: string; symbol: string; name: string } | null> {
  try {
    const res = await fetch(
      `${BASE_URL}/coins/${platform}/contract/${contractAddress.toLowerCase()}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return {
      id: data.id,
      symbol: data.symbol?.toUpperCase() ?? '',
      name: data.name ?? '',
    };
  } catch {
    return null;
  }
}

/**
 * Detecta si un string es una dirección de contrato (hex 0x...).
 */
export function isContractAddress(input: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/i.test(input.trim());
}
