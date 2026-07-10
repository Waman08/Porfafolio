/* ============================================
 * Tipos TypeScript para el esquema de Supabase
 * ============================================ */

/** Tipos de activos soportados por el sistema */
export type TipoActivo = 'crypto' | 'accion' | 'etf' | 'materia_prima';

/** Registro de la tabla `usuarios` */
export interface Usuario {
  id: string;
  email: string;
  created_at: string;
}

/** Registro de la tabla `activos_cartera` */
export interface ActivoCartera {
  id: string;
  usuario_id: string;
  ticker: string;
  tipo_activo: TipoActivo;
  cantidad: number;
  created_at: string;
  updated_at: string;
}

/** Payload para crear un nuevo activo */
export interface NuevoActivo {
  ticker: string;
  tipo_activo: TipoActivo;
  cantidad: number;
}

/** Datos de mercado simulados para un activo */
export interface DatosMercado {
  ticker: string;
  precio: number;
  cambio_24h: number;
  moneda: string;
}

/** Posición completa: activo + datos de mercado calculados */
export interface PosicionCartera {
  id: string;
  ticker: string;
  tipo_activo: TipoActivo;
  cantidad: number;
  precio: number;
  valor_total: number;
  cambio_24h: number;
}

/** Respuesta del endpoint de análisis de IA */
export interface AnalisisIA {
  contenido: string;
  generado_en: string;
  modelo: string;
  tickers_analizados: string[];
}

/** Tipado para la base de datos Supabase (compatible con supabase-js genérico) */
export interface Database {
  public: {
    Tables: {
      usuarios: {
        Row: Usuario;
        Insert: Partial<Usuario>;
        Update: Partial<Usuario>;
      };
      activos_cartera: {
        Row: ActivoCartera;
        Insert: Omit<ActivoCartera, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<ActivoCartera, 'id' | 'usuario_id'>>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
