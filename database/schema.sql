-- ============================================
-- Analizador Integral de Trasfondo de Cartera
-- Esquema SQL para Supabase (PostgreSQL)
-- ============================================

-- Tabla: usuarios
-- Almacena la información básica de cada usuario del sistema.
CREATE TABLE IF NOT EXISTS usuarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tabla: activos_cartera
-- Registra cada posición individual de un usuario.
-- tipo_activo usa CHECK constraint en lugar de ENUM para facilitar la extensión
-- sin necesidad de migraciones ALTER TYPE.
CREATE TABLE IF NOT EXISTS activos_cartera (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  ticker TEXT NOT NULL,
  tipo_activo TEXT NOT NULL CHECK (tipo_activo IN ('crypto', 'accion', 'etf', 'materia_prima')),
  cantidad DECIMAL(18, 8) NOT NULL CHECK (cantidad > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índices para consultas frecuentes
CREATE INDEX IF NOT EXISTS idx_activos_usuario ON activos_cartera(usuario_id);
CREATE INDEX IF NOT EXISTS idx_activos_tipo ON activos_cartera(tipo_activo);
CREATE INDEX IF NOT EXISTS idx_activos_ticker ON activos_cartera(ticker);

-- Row Level Security (RLS)
-- Activar en ambas tablas para protección a nivel de fila.
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE activos_cartera ENABLE ROW LEVEL SECURITY;

-- Política: Un usuario solo puede ver sus propios datos.
CREATE POLICY "usuarios_select_own" ON usuarios
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "activos_select_own" ON activos_cartera
  FOR SELECT USING (auth.uid() = usuario_id);

CREATE POLICY "activos_insert_own" ON activos_cartera
  FOR INSERT WITH CHECK (auth.uid() = usuario_id);

CREATE POLICY "activos_delete_own" ON activos_cartera
  FOR DELETE USING (auth.uid() = usuario_id);

-- Función: Actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON activos_cartera
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
