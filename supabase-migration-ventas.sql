-- Migración: Sistema de Ventas e Ingresos
-- Ejecutar en Supabase SQL Editor

-- 1. Tabla de ventas
CREATE TABLE IF NOT EXISTS ventas (
  id BIGSERIAL PRIMARY KEY,
  producto_id BIGINT REFERENCES productos(id) ON DELETE CASCADE,
  vendedor_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  comprador_nombre TEXT NOT NULL,
  comprador_contacto TEXT,
  comprador_id UUID REFERENCES auth.users(id),
  cantidad NUMERIC NOT NULL CHECK (cantidad > 0),
  unidad_medida TEXT NOT NULL,
  precio_unitario NUMERIC NOT NULL CHECK (precio_unitario >= 0),
  total NUMERIC GENERATED ALWAYS AS (cantidad * precio_unitario) STORED,
  fecha_venta TIMESTAMPTZ DEFAULT NOW(),
  notas TEXT,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Índices para consultas rápidas
CREATE INDEX IF NOT EXISTS idx_ventas_vendedor_fecha ON ventas(vendedor_id, fecha_venta DESC);
CREATE INDEX IF NOT EXISTS idx_ventas_producto ON ventas(producto_id);
CREATE INDEX IF NOT EXISTS idx_ventas_fecha ON ventas(fecha_venta DESC);

-- 3. RLS (Row Level Security)
ALTER TABLE ventas ENABLE ROW LEVEL SECURITY;

-- Política: vendedor ve solo sus ventas
CREATE POLICY "Vendedor ve sus ventas" ON ventas
  FOR SELECT USING (auth.uid() = vendedor_id);

-- Política: vendedor inserta sus ventas
CREATE POLICY "Vendedor inserta ventas" ON ventas
  FOR INSERT WITH CHECK (auth.uid() = vendedor_id);

-- Política: vendedor actualiza sus ventas (opcional, para correcciones)
CREATE POLICY "Vendedor actualiza sus ventas" ON ventas
  FOR UPDATE USING (auth.uid() = vendedor_id);

-- 4. Función helper: stock actual de un producto
CREATE OR REPLACE FUNCTION stock_actual_producto(p_producto_id BIGINT)
RETURNS NUMERIC AS $$
DECLARE
  v_inicial NUMERIC;
  v_vendido NUMERIC;
BEGIN
  -- Cantidad inicial (extraer número de cantidad_disponible)
  SELECT COALESCE(NULLIF(regexp_replace(cantidad_disponible, '\D', '', 'g'), '')::numeric, 0)
  INTO v_inicial
  FROM productos WHERE id = p_producto_id;

  -- Total vendido
  SELECT COALESCE(SUM(cantidad), 0)
  INTO v_vendido
  FROM ventas WHERE producto_id = p_producto_id;

  RETURN GREATEST(v_inicial - v_vendido, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Vista para dashboard de ingresos (opcional, para queries más simples)
CREATE OR REPLACE VIEW vista_ingresos_vendedor AS
SELECT
  v.vendedor_id,
  DATE_TRUNC('day', v.fecha_venta)::date as dia,
  DATE_TRUNC('week', v.fecha_venta)::date as semana,
  DATE_TRUNC('month', v.fecha_venta)::date as mes,
  DATE_TRUNC('year', v.fecha_venta)::date as anio,
  COUNT(*) as num_ventas,
  SUM(v.total) as total_ingresos,
  SUM(v.cantidad) as total_cantidad
FROM ventas v
GROUP BY v.vendedor_id, dia, semana, mes, anio;

-- 6. Grant permissions
GRANT SELECT ON vista_ingresos_vendedor TO authenticated;