import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase-client";
import type { VentaInput, IngresosPeriodo, TopProducto, VentaReciente, DbVenta } from "@/lib/supabase-client";

const FIVE_MINUTES = 5 * 60 * 1000;

// ===== HELPERS DE FECHA =====
function inicioDeHoy() { return new Date(new Date().setHours(0,0,0,0)).toISOString(); }
function inicioDeSemana() {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay());
  d.setHours(0,0,0,0);
  return d.toISOString();
}
function inicioDeMes() { return new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString(); }
function inicioDeAnio() { return new Date(new Date().getFullYear(), 0, 1).toISOString(); }

// ===== QUERIES =====

// Ingresos de HOY
export function useIngresosHoy(vendedorId: string | null) {
  return useQuery({
    queryKey: ["ingresos", "hoy", vendedorId],
    enabled: !!vendedorId,
    staleTime: FIVE_MINUTES,
    queryFn: async (): Promise<IngresosPeriodo> => {
      if (!vendedorId) return { total: 0, num_ventas: 0 };
      const { data, error } = await supabase
        .from("ventas")
        .select("total")
        .eq("vendedor_id", vendedorId)
        .gte("fecha_venta", inicioDeHoy());
      if (error) throw error;
      const total = data?.reduce((s, v) => s + Number(v.total), 0) || 0;
      return { total, num_ventas: data?.length || 0 };
    },
  });
}

// Ingresos de ESTA SEMANA
export function useIngresosSemana(vendedorId: string | null) {
  return useQuery({
    queryKey: ["ingresos", "semana", vendedorId],
    enabled: !!vendedorId,
    staleTime: FIVE_MINUTES,
    queryFn: async (): Promise<IngresosPeriodo> => {
      if (!vendedorId) return { total: 0, num_ventas: 0 };
      const { data, error } = await supabase
        .from("ventas")
        .select("total")
        .eq("vendedor_id", vendedorId)
        .gte("fecha_venta", inicioDeSemana());
      if (error) throw error;
      const total = data?.reduce((s, v) => s + Number(v.total), 0) || 0;
      return { total, num_ventas: data?.length || 0 };
    },
  });
}

// Ingresos de ESTE MES
export function useIngresosMes(vendedorId: string | null) {
  return useQuery({
    queryKey: ["ingresos", "mes", vendedorId],
    enabled: !!vendedorId,
    staleTime: FIVE_MINUTES,
    queryFn: async (): Promise<IngresosPeriodo> => {
      if (!vendedorId) return { total: 0, num_ventas: 0 };
      const { data, error } = await supabase
        .from("ventas")
        .select("total")
        .eq("vendedor_id", vendedorId)
        .gte("fecha_venta", inicioDeMes());
      if (error) throw error;
      const total = data?.reduce((s, v) => s + Number(v.total), 0) || 0;
      return { total, num_ventas: data?.length || 0 };
    },
  });
}

// Ingresos de ESTE AÑO
export function useIngresosAnio(vendedorId: string | null) {
  return useQuery({
    queryKey: ["ingresos", "anio", vendedorId],
    enabled: !!vendedorId,
    staleTime: FIVE_MINUTES,
    queryFn: async (): Promise<IngresosPeriodo> => {
      if (!vendedorId) return { total: 0, num_ventas: 0 };
      const { data, error } = await supabase
        .from("ventas")
        .select("total")
        .eq("vendedor_id", vendedorId)
        .gte("fecha_venta", inicioDeAnio());
      if (error) throw error;
      const total = data?.reduce((s, v) => s + Number(v.total), 0) || 0;
      return { total, num_ventas: data?.length || 0 };
    },
  });
}

// Top 5 productos más vendidos
export function useTopProductos(vendedorId: string | null) {
  return useQuery({
    queryKey: ["top-productos", vendedorId],
    enabled: !!vendedorId,
    staleTime: FIVE_MINUTES,
    queryFn: async (): Promise<TopProducto[]> => {
      if (!vendedorId) return [];
      const { data, error } = await supabase
        .from("ventas")
        .select(`
          producto_id,
          cantidad,
          total,
          productos:producto_id (id, nombre, categoria)
        `)
        .eq("vendedor_id", vendedorId);
      if (error) throw error;

      // Agrupar por producto
      const mapa = new Map<number, TopProducto>();
      data?.forEach(v => {
        const p = v.productos as any;
        if (!p) return;
        const key = p.id;
        const existing = mapa.get(key);
        if (existing) {
          existing.cantidad_vendida += v.cantidad;
          existing.ingresos += v.total;
        } else {
          mapa.set(key, {
            producto_id: p.id,
            nombre: p.nombre,
            categoria: p.categoria,
            cantidad_vendida: v.cantidad,
            ingresos: v.total,
          });
        }
      });
      return Array.from(mapa.values())
        .sort((a, b) => b.ingresos - a.ingresos)
        .slice(0, 5);
    },
  });
}

// Ventas recientes (últimas 10)
export function useVentasRecientes(vendedorId: string | null) {
  return useQuery({
    queryKey: ["ventas-recientes", vendedorId],
    enabled: !!vendedorId,
    staleTime: FIVE_MINUTES,
    queryFn: async (): Promise<VentaReciente[]> => {
      if (!vendedorId) return [];
      const { data, error } = await supabase
        .from("ventas")
        .select(`
          *,
          productos:producto_id (nombre)
        `)
        .eq("vendedor_id", vendedorId)
        .order("fecha_venta", { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data || []).map(v => ({
        ...v,
        producto_nombre: (v.productos as any)?.nombre || "Producto eliminado",
      }));
    },
  });
}

// Productos del vendedor (para selector en modal)
export function useMisProductosParaVenta(vendedorId: string | null) {
  return useQuery({
    queryKey: ["mis-productos-venta", vendedorId],
    enabled: !!vendedorId,
    staleTime: FIVE_MINUTES,
    queryFn: async () => {
      if (!vendedorId) return [];
      const { data, error } = await supabase
        .from("productos")
        .select("id, nombre, precio_unitario, unidad_medida, cantidad_disponible, pausado")
        .eq("vendedor_id", vendedorId)
        .eq("pausado", false)
        .order("nombre");
      if (error) throw error;
      return data || [];
    },
  });
}

// ===== MUTATIONS =====

// Registrar venta
export function useRegistrarVenta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (venta: VentaInput) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Debes iniciar sesión");

      const { data, error } = await supabase
        .from("ventas")
        .insert({
          ...venta,
          vendedor_id: user.id,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      // Invalidar todas las queries de ingresos y ventas
      qc.invalidateQueries({ queryKey: ["ingresos"] });
      qc.invalidateQueries({ queryKey: ["top-productos"] });
      qc.invalidateQueries({ queryKey: ["ventas-recientes"] });
      qc.invalidateQueries({ queryKey: ["mis-productos-venta"] });
      // También invalidar dashboard para que se actualice stock
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

// ===== UTILIDADES =====

// Calcular stock actual de un producto
export function calcularStockActual(
  cantidadInicial: string,
  ventasDelProducto: DbVenta[]
): number {
  const inicial = parseInt(cantidadInicial?.replace(/\D/g, "") || "0");
  const vendido = ventasDelProducto.reduce((s, v) => s + Number(v.cantidad), 0);
  return Math.max(inicial - vendido, 0);
}