const MARGEN_SUGERIDO = 0.25;
const MARGEN_MINIMO = 0.10;

const precioSugerido = (costo) => Math.round(Number(costo) * (1 + MARGEN_SUGERIDO) * 100) / 100;

module.exports = { MARGEN_SUGERIDO, MARGEN_MINIMO, precioSugerido };
