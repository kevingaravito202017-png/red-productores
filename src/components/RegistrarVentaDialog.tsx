"use client";

import { useState, useEffect } from "react";
import { X, DollarSign, Check, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useMisProductosParaVenta } from "@/hooks/useVentas";
import { useRegistrarVenta } from "@/hooks/useVentas";
import type { DbProduct } from "@/lib/supabase-client";
import { cn } from "@/lib/utils";

interface RegistrarVentaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function RegistrarVentaDialog({ open, onOpenChange, onSuccess }: RegistrarVentaDialogProps) {
  const { data: productos = [], isLoading: loadingProductos } = useMisProductosParaVenta(null);
  const registrarVenta = useRegistrarVenta();

  const [productoId, setProductoId] = useState<string>("");
  const [compradorNombre, setCompradorNombre] = useState("");
  const [compradorContacto, setCompradorContacto] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [precio, setPrecio] = useState("");
  const [notas, setNotas] = useState("");
  const [error, setError] = useState("");
  const [exito, setExito] = useState(false);

  // Valores derivados del producto seleccionado
  const productoSeleccionado = productos.find(p => p.id === productoId);
  const unidad = productoSeleccionado?.unidad_medida || "";
  const precioSugerido = productoSeleccionado?.precio_unitario || 0;
  const total = cantidad && precio ? Number(cantidad) * Number(precio) : 0;

  // Resetear formulario al cerrar/abrir
  useEffect(() => {
    if (open) {
      setProductoId("");
      setCompradorNombre("");
      setCompradorContacto("");
      setCantidad("");
      setPrecio("");
      setNotas("");
      setError("");
      setExito(false);
      // Pre-llenar precio si hay producto preseleccionado
      if (productoId && precioSugerido) setPrecio(String(precioSugerido));
    }
  }, [open, productoId, precioSugerido]);

  // Auto-llenar precio al cambiar producto
  useEffect(() => {
    if (productoSeleccionado && !precio) {
      setPrecio(String(precioSugerido));
    }
  }, [productoSeleccionado, precio, precioSugerido]);

  const puedeGuardar = productoId && compradorNombre.trim() && cantidad && precio && !registrarVenta.isPending;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!productoId) return setError("Selecciona un producto");
    if (!compradorNombre.trim()) return setError("Escribe el nombre del comprador");
    const cantNum = Number(cantidad);
    if (!cantNum || cantNum <= 0) return setError("Cantidad debe ser mayor a 0");
    const precNum = Number(precio);
    if (!precNum || precNum <= 0) return setError("Precio debe ser mayor a 0");

    try {
      await registrarVenta.mutateAsync({
        producto_id: Number(productoId),
        comprador_nombre: compradorNombre.trim(),
        comprador_contacto: compradorContacto.trim() || undefined,
        cantidad: cantNum,
        unidad_medida: unidad,
        precio_unitario: precNum,
        notas: notas.trim() || undefined,
      });
      setExito(true);
      setTimeout(() => {
        onOpenChange(false);
        onSuccess?.();
      }, 1200);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error guardando la venta";
      setError(msg);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-2">
            <DollarSign className="h-6 w-6 text-green-600" /> Registrar Venta
          </DialogTitle>
          <DialogDescription className="text-base">
            Anota lo que vendiste. El inventario y tus ingresos se actualizan solos.
          </DialogDescription>
        </DialogHeader>

        {exito ? (
          // Pantalla de éxito
          <div className="py-8 text-center space-y-4">
            <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-green-100 text-green-600">
              <Check className="h-10 w-10" />
            </div>
            <h3 className="text-xl font-bold text-green-700">¡Venta guardada!</h3>
            <p className="text-lg font-semibold text-green-600">
              ${total.toLocaleString("es-CO")}
            </p>
            <p className="text-sm text-muted-foreground">
              Tu inventario e ingresos ya se actualizaron.
            </p>
          </div>
        ) : (
          // Formulario
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 rounded-md bg-red-50 border border-red-200 p-3 text-red-700">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <span className="text-sm font-medium">{error}</span>
              </div>
            )}

            {/* 1. Qué vendiste */}
            <div>
              <Label htmlFor="producto" className="text-base font-semibold block mb-1">
                ¿Qué vendiste? <span className="text-red-500">*</span>
              </Label>
              {loadingProductos ? (
                <div className="h-12 rounded-md border border-input bg-muted flex items-center justify-center text-muted-foreground">
                  Cargando tus productos...
                </div>
              ) : (
                <Select value={productoId} onValueChange={setProductoId}>
                  <SelectTrigger id="producto" className="h-12 text-base" disabled={productos.length === 0}>
                    <SelectValue placeholder="Elige tu producto" />
                  </SelectTrigger>
                  <SelectContent>
                    {productos.length === 0 ? (
                      <SelectItem value="" disabled>No tienes productos activos</SelectItem>
                    ) : (
                      productos.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.nombre} — ${Number(p.precio_unitario).toLocaleString("es-CO")}/{p.unidad_medida}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* 2. A quién */}
            <div>
              <Label htmlFor="comprador" className="text-base font-semibold block mb-1">
                Nombre del comprador <span className="text-red-500">*</span>
              </Label>
              <Input
                id="comprador"
                className="h-12 text-base"
                placeholder="Ej: Juan Pérez"
                value={compradorNombre}
                onChange={e => setCompradorNombre(e.target.value)}
                autoComplete="name"
                required
              />
            </div>

            {/* 3. Contacto (opcional) */}
            <div>
              <Label htmlFor="contacto" className="text-base font-semibold block mb-1">
                Celular / Contacto (opcional)
              </Label>
              <Input
                id="contacto"
                className="h-12 text-base"
                placeholder="Ej: 300 123 4567"
                value={compradorContacto}
                onChange={e => setCompradorContacto(e.target.value)}
                inputMode="tel"
              />
            </div>

            {/* 4. Cantidad y Precio - en fila */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="cantidad" className="text-base font-semibold block mb-1">
                  Cantidad <span className="text-red-500">*</span>
                  {unidad && <span className="text-sm font-normal text-muted-foreground ml-1">({unidad})</span>}
                </Label>
                <Input
                  id="cantidad"
                  className="h-12 text-base text-center text-lg font-semibold"
                  inputMode="numeric"
                  placeholder="Ej: 50"
                  value={cantidad}
                  onChange={e => setCantidad(e.target.value.replace(/\D/g, ""))}
                  required
                />
              </div>
              <div>
                <Label htmlFor="precio" className="text-base font-semibold block mb-1">
                  Precio por {unidad || "unidad"} <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                  <Input
                    id="precio"
                    className="h-12 text-base text-right pl-8 pr-3 font-semibold"
                    inputMode="numeric"
                    placeholder="2.500"
                    value={precio}
                    onChange={e => setPrecio(e.target.value.replace(/\D/g, ""))}
                    required
                  />
                </div>
              </div>
            </div>

            {/* 5. Total GRANDE */}
            <div className={cn(
              "rounded-xl p-4 text-center border-2 transition-colors",
              total > 0 ? "bg-green-50 border-green-200" : "bg-muted border-border"
            )}>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">TOTAL</p>
              <p className={cn(
                "mt-1 text-3xl font-black tabular-nums",
                total > 0 ? "text-green-700" : "text-muted-foreground"
              )}>
                {total > 0
                  ? `$${total.toLocaleString("es-CO")}`
                  : "—"}
              </p>
              {total > 0 && (
                <p className="mt-1 text-sm text-green-600">
                  {cantidad} {unidad} × ${Number(precio).toLocaleString("es-CO")}
                </p>
              )}
            </div>

            {/* 6. Notas (opcional) */}
            <div>
              <Label htmlFor="notas" className="text-base font-semibold block mb-1">
                Notas (opcional)
              </Label>
              <textarea
                id="notas"
                className="min-h-20 w-full rounded-md border border-input bg-card px-3 py-2 text-base"
                placeholder="Ej: Pagó en efectivo, entrega el martes"
                value={notas}
                onChange={e => setNotas(e.target.value)}
                rows={3}
              />
            </div>

            {/* Botones */}
            <DialogFooter className="gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1 h-12 text-base font-semibold"
                onClick={() => onOpenChange(false)}
                disabled={registrarVenta.isPending}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="flex-1 h-12 text-base font-black text-lg gap-2 bg-green-600 hover:bg-green-700"
                disabled={!puedeGuardar || registrarVenta.isPending}
              >
                {registrarVenta.isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" /> Guardando...
                  </>
                ) : (
                  <>
                    <Check className="h-5 w-5" /> Guardar Venta
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}