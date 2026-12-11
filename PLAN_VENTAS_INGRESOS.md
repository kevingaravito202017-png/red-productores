# Plan: Sistema de Ventas e Ingresos para Campesinos

## Objetivo
Permitir al vendedor registrar ventas simples, actualizar inventario automáticamente y ver ingresos por períodos (día/semana/mes/año) con UI ultra-simple.

---

## 1. Cambios en Base de Datos (Supabase)

### Nueva tabla: `ventas`
```sql
CREATE TABLE ventas (
  id BIGSERIAL PRIMARY KEY,
  producto_id BIGINT REFERENCES productos(id) ON DELETE CASCADE,
  vendedor_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  comprador_nombre TEXT NOT NULL,
  comprador_contacto TEXT,
  comprador_id UUID REFERENCES auth.users(id),
  cantidad NUMERIC NOT NULL,
  unidad_medida TEXT NOT NULL,
  precio_unitario NUMERIC NOT NULL,
  total NUMERIC GENERATED ALWAYS AS (cantidad * precio_unitario) STORED,
  fecha_venta TIMESTAMPTZ DEFAULT NOW(),
  notas TEXT,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para consultas rápidas
CREATE INDEX idx_ventas_vendedor_fecha ON ventas(vendedor_id, fecha_venta DESC);
CREATE INDEX idx_ventas_producto ON ventas(producto_id);
```

### Actualizar tabla `productos` (opcional - campo calculado)
No se necesita columna extra. El "stock actual" se calcula:
```
stock_actual = cantidad_disponible_inicial - SUM(ventas.cantidad WHERE producto_id = X)
```

---

## 2. Dashboard - Nueva Pestaña "Ingresos"

### Estructura de tabs actualizada:
```
[ Mis Ventas ] [ Ingresos ] [ Mis Compras ]
```

### Vista "Ingresos" - Diseño simple (tarjetas grandes):

```
┌─────────────────────────────────────────────────────────────┐
│  INGRESOS                          [Registrar Venta] 💰     │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│  │    HOY   │ │ SEMANA   │ │   MES    │ │   AÑO    │        │
│  │  $125.000│ │ $890.000 │ │$3.200.000│ │$12.500.000│       │
│  │  3 ventas│ │ 18 ventas│ │ 65 ventas│ │ 240 ventas│       │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘        │
├─────────────────────────────────────────────────────────────┤
│  MÁS VENDIDOS (Top 5)              VENTAS RECIENTES         │
│  ┌──────────────────────────┐      ┌────────────────────┐   │
│  │ 1. Plátano hartón  - $2.1M│      │ Juan Pérez - 50kg  │   │
│  │ 2. Cacao de finca  - $890K│      │ Plátano - $125.000 │   │
│  │ 3. Yuca criolla   - $450K │      │ Hace 2 horas       │   │
│  └──────────────────────────┘      └────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Flujo "Registrar Venta" - ULTRA SIMPLE

### Paso único (modal):
```
┌─────────────────────────────────────┐
│        REGISTRAR VENTA              │
├─────────────────────────────────────┤
│  ¿Qué vendiste?     [Plátano hartón ▼]│
│  ¿A quién?          [Juan Pérez      ]│
│  ¿Cuánto?           [ 50 ] [kilos ▼] │
│  Precio por kilo    [ 2.500 ]       │
│  ─────────────────────────────────  │
│  TOTAL: $125.000  ← cálculo automático│
│                                     │
│  [Cancelar]      [Guardar Venta]    │
└─────────────────────────────────────┘
```

**Reglas de simplicidad:**
- Selector de producto = solo sus productos activos
- Comprador = texto libre (no busca en BD)
- Unidad = se autocompleta del producto seleccionado
- Precio = se autocompleta del producto, editable
- Total = se calcula y muestra GRANDE

---

## 4. Actualización Automática

Al guardar venta:
1. Insert en tabla `ventas`
2. **NO tocar tabla `productos`** - el stock se calcula en tiempo real
3. Refresh automático del dashboard (realtime ya existe)

---

## 5. Consultas SQL para Dashboard

### Ingresos por período:
```sql
-- Hoy
SELECT COALESCE(SUM(total),0) as total, COUNT(*) as num_ventas
FROM ventas 
WHERE vendedor_id = $1 AND fecha_venta >= CURRENT_DATE;

-- Esta semana
SELECT COALESCE(SUM(total),0) as total, COUNT(*) as num_ventas
FROM ventas 
WHERE vendedor_id = $1 AND fecha_venta >= DATE_TRUNC('week', CURRENT_DATE);

-- Este mes
SELECT COALESCE(SUM(total),0) as total, COUNT(*) as num_ventas
FROM ventas 
WHERE vendedor_id = $1 AND fecha_venta >= DATE_TRUNC('month', CURRENT_DATE);

-- Este año
SELECT COALESCE(SUM(total),0) as total, COUNT(*) as num_ventas
FROM ventas 
WHERE vendedor_id = $1 AND fecha_venta >= DATE_TRUNC('year', CURRENT_DATE);
```

### Top productos:
```sql
SELECT p.nombre, p.categoria, SUM(v.total) as ingresos, SUM(v.cantidad) as cantidad_vendida
FROM ventas v
JOIN productos p ON p.id = v.producto_id
WHERE v.vendedor_id = $1
GROUP BY p.id, p.nombre, p.categoria
ORDER BY ingresos DESC
LIMIT 5;
```

### Ventas recientes (últimas 10):
```sql
SELECT v.*, p.nombre as producto_nombre
FROM ventas v
JOIN productos p ON p.id = v.producto_id
WHERE v.vendedor_id = $1
ORDER BY v.fecha_venta DESC
LIMIT 10;
```

---

## 6. Stock Actual en Productos (My Products)

En `ProductCard` mostrar:
```
Disponible: 130 kilos  (era 180 - vendió 50)
Vendido: 50 kilos
```

Cálculo en frontend:
```typescript
const vendido = ventas.filter(v => v.producto_id === product.id)
  .reduce((sum, v) => sum + v.cantidad, 0);
const inicial = parseAmount(product.cantidad_disponible);
const actual = inicial - vendido;
```

---

## 7. UI/UX para Campesinos (Principios)

| Principio | Implementación |
|-----------|----------------|
| **Pocos pasos** | 1 modal, 4 campos, 1 botón |
| **Texto grande** | `text-lg` mínimo, `text-2xl` para totales |
| **Colores claros** | Verde=ingresos, Azul=stock, Naranja=acciones |
| **Iconos grandes** | `h-8 w-8` o más |
| **Sin jerga** | "Registrar venta" no "Crear transacción" |
| **Confirmación visual** | Toast grande "✅ Venta guardada: $125.000" |
| **Acceso directo** | Botón flotante o en header siempre visible |

---

## 8. Archivos a Crear/Modificar

### Nuevos:
- `supabase-migration-ventas.sql` - Migración BD
- `src/components/RegistrarVentaDialog.tsx` - Modal simple
- `src/hooks/useVentas.ts` - Hook para queries de ventas

### Modificados:
- `src/routes/dashboard.tsx` - Nueva tab "Ingresos", lógica de ventas
- `src/components/ProductCard.tsx` (o inline) - Mostrar stock actual
- `src/lib/supabase-client.ts` - Types para tabla ventas

---

## 9. Orden de Implementación

1. **Migración BD** → Ejecutar en Supabase SQL Editor
2. **Types TypeScript** → Agregar interfaces
3. **Hook `useVentas`** → Queries React Query / supabase
4. **Componente `RegistrarVentaDialog`** → Modal simple
5. **Tab "Ingresos" en Dashboard** → Cards + listas
6. **Actualizar `ProductCard`** → Mostrar stock real
7. **Botón "Registrar Venta"** → En header de dashboard
8. **Test manual** → Crear ventas, ver ingresos, stock

---

## 10. Qué NO hacer (por simplicidad)

- ❌ Facturación electrónica / DIAN
- ❌ Múltiples compradores por venta
- ❌ Devoluciones / anulaciones complejas
- ❌ Reportes PDF/Excel (futuro)
- ❌ Notificaciones push al comprador
- ❌ Estados de pago (pendiente/pagado) - solo "venta registrada"
- ❌ Histórico de precios - solo precio actual

---

## 11. Estimación

| Tarea | Tiempo |
|-------|--------|
| Migración BD + Types | 15 min |
| Hook useVentas | 20 min |
| RegistrarVentaDialog | 30 min |
| Tab Ingresos (UI + lógica) | 45 min |
| ProductCard stock real | 15 min |
| Integración + tests | 20 min |
| **Total** | **~2.5 horas** |

---

## 12. Próximos pasos (post-MVP)

- [ ] Exportar a Excel/CSV
- [ ] Gráfico de líneas (Recharts ya instalado)
- [ ] Filtros por fecha personalizados
- [ ] Venta "a crédito" vs "contado"
- [ ] Notificación al comprador vía chat
- [ ] Resumen semanal por WhatsApp (twilio)