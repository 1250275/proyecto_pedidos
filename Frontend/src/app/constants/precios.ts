export const MARGEN_SUGERIDO = 0.25;
export const MARGEN_MINIMO = 0.1;

export const precioSugerido = (costo: number): number => Math.round(costo * (1 + MARGEN_SUGERIDO) * 100) / 100;

export const margen = (venta: number | null | undefined, costo: number | null | undefined): number | null =>
  venta == null || costo == null || Number(costo) <= 0 ? null : (Number(venta) - Number(costo)) / Number(costo);

export const ESTADOS_OC: Record<string, { texto: string; clase: string }> = {
  pendiente: { texto: 'Por aprobar', clase: 'text-bg-warning' },
  aprobada: { texto: 'Por recibir', clase: 'text-bg-info' },
  recibida: { texto: 'Recibida', clase: 'text-bg-success' },
  anulada: { texto: 'Anulada', clase: 'text-bg-secondary' },
};
