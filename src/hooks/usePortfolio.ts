/* ============================================
 * Hook: usePortfolio
 * Gestiona el estado CRUD de la cartera.
 * Conectado a Supabase para persistencia y
 * a /api/prices para precios en tiempo real.
 * ============================================ */
'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import type { PosicionCartera, TipoActivo } from '@/lib/types/database';
import { createClient } from '@/lib/supabase/client';

/** Resultado de intentar agregar un activo */
export interface ResultadoAgregar {
  exito: boolean;
  error?: string;
  tickerResuelto?: string;
}

/** Resultado de precio desde la API */
interface PrecioAPI {
  precio: number;
  cambio_24h: number;
  nombre: string;
  ticker_resuelto: string;
  encontrado: boolean;
}

export function usePortfolio() {
  const [posiciones, setPosiciones] = useState<PosicionCartera[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const supabase = useMemo(() => createClient() as any, []);

  // ── Cargar posiciones desde Supabase + precios reales ──
  const cargarPortfolio = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // 1. Obtener el usuario autenticado
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setPosiciones([]);
        setIsLoading(false);
        return;
      }

      // 2. Traer activos de Supabase
      const { data, error: dbError } = await supabase
        .from('activos_cartera')
        .select('*')
        .eq('usuario_id', user.id)
        .order('created_at', { ascending: true });
      const activos = data as any[] | null;

      if (dbError) {
        console.error('[usePortfolio] DB error:', dbError);
        setError('Error al cargar el portafolio. Intentá de nuevo.');
        setIsLoading(false);
        return;
      }

      if (!activos || activos.length === 0) {
        setPosiciones([]);
        setIsLoading(false);
        return;
      }

      // 3. Pedir precios reales a nuestra API
      const items = activos.map(a => ({
        ticker: a.ticker,
        tipo_activo: a.tipo_activo,
      }));

      let precios: Record<string, PrecioAPI> = {};
      try {
        const res = await fetch('/api/prices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items }),
        });
        if (res.ok) {
          const data = await res.json();
          precios = data.precios ?? {};
        }
      } catch (e) {
        console.warn('[usePortfolio] Precio API no disponible, mostrando sin precios:', e);
      }

      // 4. Combinar datos de Supabase con precios
      const posicionesConPrecio: PosicionCartera[] = activos.map(a => {
        const precioData = precios[a.ticker];
        const precio = precioData?.precio ?? 0;
        const cantidad = Number(a.cantidad);
        return {
          id: a.id,
          ticker: a.ticker,
          tipo_activo: a.tipo_activo as TipoActivo,
          cantidad,
          precio,
          valor_total: cantidad * precio,
          cambio_24h: precioData?.cambio_24h ?? 0,
        };
      });

      setPosiciones(posicionesConPrecio);
    } catch (e) {
      console.error('[usePortfolio] Error:', e);
      setError('Error inesperado al cargar datos.');
    } finally {
      setIsLoading(false);
    }
  }, [supabase]);

  // Cargar al montar el componente
  useEffect(() => {
    cargarPortfolio();
  }, [cargarPortfolio]);

  /** Agrega un nuevo activo — valida precio real, luego inserta en Supabase */
  const agregarActivo = useCallback(async (nuevo: {
    ticker: string;
    tipo_activo: TipoActivo;
    cantidad: number;
  }): Promise<ResultadoAgregar> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { exito: false, error: 'No autenticado. Iniciá sesión de nuevo.' };
      }

      if (nuevo.cantidad <= 0 || isNaN(nuevo.cantidad)) {
        return { exito: false, error: 'La cantidad debe ser un número mayor a 0.' };
      }

      const tickerClean = nuevo.ticker.trim().toUpperCase();

      // 1. Verificar que el ticker tiene precio real
      let precioData: PrecioAPI | null = null;
      try {
        const res = await fetch('/api/prices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: [{ ticker: nuevo.ticker.trim(), tipo_activo: nuevo.tipo_activo }],
          }),
        });
        if (res.ok) {
          const data = await res.json();
          precioData = data.precios?.[nuevo.ticker.trim()] ?? null;
        }
      } catch {
        return { exito: false, error: 'No se pudo verificar el precio. Intentá de nuevo.' };
      }

      if (!precioData || !precioData.encontrado) {
        return {
          exito: false,
          error: `No se encontró precio para "${tickerClean}". Verificá el ticker o nombre del activo.`,
        };
      }

      const tickerResuelto = precioData.ticker_resuelto || tickerClean;

      // 2. Verificar si ya existe en Supabase — si existe, sumar cantidad
      const { data } = await supabase
        .from('activos_cartera')
        .select('id, cantidad')
        .eq('usuario_id', user.id)
        .eq('ticker', tickerResuelto)
        .eq('tipo_activo', nuevo.tipo_activo)
        .maybeSingle();
      const existente = data as any;

      if (existente) {
        // Sumar cantidad
        const nuevaCantidad = Number(existente.cantidad) + nuevo.cantidad;
        const { error: updateError } = await supabase
          .from('activos_cartera')
          .update({ cantidad: nuevaCantidad } as any)
          .eq('id', (existente as any).id);

        if (updateError) {
          return { exito: false, error: `Error al actualizar: ${updateError.message}` };
        }
      } else {
        // Insertar nuevo
        const { error: insertError } = await supabase
          .from('activos_cartera')
          .insert({
            usuario_id: user.id,
            ticker: tickerResuelto,
            tipo_activo: nuevo.tipo_activo,
            cantidad: nuevo.cantidad,
          } as any);

        if (insertError) {
          return { exito: false, error: `Error al guardar: ${insertError.message}` };
        }
      }

      // 3. Refrescar datos
      await cargarPortfolio();

      return { exito: true, tickerResuelto };
    } catch (e) {
      console.error('[agregarActivo] Error:', e);
      return { exito: false, error: 'Error inesperado. Intentá de nuevo.' };
    }
  }, [supabase, cargarPortfolio]);

  /** Elimina un activo de la cartera */
  const eliminarActivo = useCallback(async (id: string) => {
    try {
      const { error: delError } = await supabase
        .from('activos_cartera')
        .delete()
        .eq('id', id);

      if (delError) {
        console.error('[eliminarActivo] Error:', delError);
        return;
      }

      // Actualizar estado local inmediatamente
      setPosiciones(prev => prev.filter(p => p.id !== id));
    } catch (e) {
      console.error('[eliminarActivo] Error:', e);
    }
  }, [supabase]);

  /** Refrescar precios sin recargar la estructura */
  const refrescarPrecios = useCallback(async () => {
    await cargarPortfolio();
  }, [cargarPortfolio]);

  /** Métricas agregadas de la cartera */
  const resumen = useMemo(() => {
    const valorTotal = posiciones.reduce((sum, p) => sum + p.valor_total, 0);
    const totalActivos = posiciones.length;
    const cambioPromedio = posiciones.length > 0
      ? posiciones.reduce((sum, p) => sum + p.cambio_24h, 0) / posiciones.length
      : 0;

    return { valorTotal, totalActivos, cambioPromedio };
  }, [posiciones]);

  return {
    posiciones,
    agregarActivo,
    eliminarActivo,
    refrescarPrecios,
    resumen,
    isLoading,
    error,
  };
}
