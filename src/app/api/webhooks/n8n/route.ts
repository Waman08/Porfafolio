/* ============================================
 * API Route: /api/webhooks/n8n
 * Extracción Segura de Cartera para Automatizaciones.
 * GET /api/webhooks/n8n?email=tu@email.com&secret=your-secret
 * ============================================ */
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import type { Database } from '@/lib/types/database';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const secret = searchParams.get('secret');
    const email = searchParams.get('email');

    // 1. Validación de Seguridad (Cero Fugas)
    const expectedSecret = process.env.N8N_WEBHOOK_SECRET;
    if (!expectedSecret) {
      return NextResponse.json({ error: 'N8N_WEBHOOK_SECRET no está configurado en el servidor.' }, { status: 500 });
    }

    if (secret !== expectedSecret) {
      return NextResponse.json({ error: 'No autorizado. Secret inválido.' }, { status: 401 });
    }

    if (!email) {
      return NextResponse.json({ error: 'Se requiere el parámetro email.' }, { status: 400 });
    }

    // 2. Conectar a Supabase usando Service Role (Bypass RLS para Webhooks)
    const supabaseAdmin = createServerClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { cookies: { getAll: () => [], setAll: () => {} } }
    );

    // 3. Obtener Usuario
    const { data: userData, error: userError } = await supabaseAdmin
      .from('usuarios')
      .select('id, email')
      .eq('email', email)
      .single();

    if (userError || !userData) {
      return NextResponse.json({ error: 'Usuario no encontrado.' }, { status: 404 });
    }

    // 4. Obtener Activos de la Cartera
    const user = userData as any;
    const { data: activos, error: activosError } = await supabaseAdmin
      .from('activos_cartera')
      .select('*')
      .eq('usuario_id', user.id);

    if (activosError) {
      return NextResponse.json({ error: 'Error al consultar la base de datos.' }, { status: 500 });
    }

    if (!activos || activos.length === 0) {
      return NextResponse.json({ 
        usuario: user.email,
        estado: 'Vacío',
        mensaje: 'La cartera no tiene activos.',
        posiciones: [],
        valor_total: 0
      });
    }

    // 5. Consultar Precios en Vivo (usando nuestra propia API de precios)
    const baseUrl = `${request.headers.get('x-forwarded-proto') || 'http'}://${request.headers.get('host')}`;
    const activosArray = activos as any[];
    const itemsParaCotizar = activosArray.map(a => ({ ticker: a.ticker, tipo_activo: a.tipo_activo }));
    
    let preciosVivos: any = {};
    try {
      const priceRes = await fetch(`${baseUrl}/api/prices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: itemsParaCotizar }),
        cache: 'no-store'
      });
      if (priceRes.ok) {
        const pData = await priceRes.json();
        preciosVivos = pData.precios || {};
      }
    } catch (e) {
      console.warn('[Webhook n8n] No se pudieron obtener precios en vivo.', e);
    }

    // 6. Construir Reporte
    let valorTotalCartera = 0;
    const posiciones = activosArray.map(activo => {
      const liveData = preciosVivos[activo.ticker];
      const precioUnitario = liveData?.precio || 0;
      const valorTotal = activo.cantidad * precioUnitario;
      valorTotalCartera += valorTotal;

      return {
        ticker: activo.ticker,
        tipo: activo.tipo_activo,
        nombre: liveData?.nombre || activo.ticker,
        cantidad: activo.cantidad,
        precio_unitario: precioUnitario,
        valor_total: valorTotal,
        variacion_24h_pct: liveData?.cambio_24h || 0
      };
    });

    // Calcular Pesos Porcentuales
    const posicionesConPeso = posiciones.map(p => ({
      ...p,
      peso_pct: valorTotalCartera > 0 ? ((p.valor_total / valorTotalCartera) * 100) : 0
    })).sort((a, b) => b.valor_total - a.valor_total);

    // 7. Respuesta JSON Estructurada para n8n
    return NextResponse.json({
      timestamp: new Date().toISOString(),
      usuario: user.email,
      resumen: {
        cantidad_activos: posiciones.length,
        valor_total_usd: valorTotalCartera,
      },
      posiciones: posicionesConPeso
    });

  } catch (error) {
    console.error('[Webhook n8n] Error general:', error);
    return NextResponse.json({ error: 'Error interno del servidor.' }, { status: 500 });
  }
}
