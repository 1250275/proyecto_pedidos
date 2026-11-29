export const ROLES = {
  ADMIN: 'Administrador',
  CASHIER: 'Cajero',
  WAREHOUSE: 'Bodeguero',
  BUYER: 'Comprador',
} as const;

export interface OpcionMenu {
  titulo: string;
  ruta: string;
  escribir: string[];
  ver?: string[];
}

export interface GrupoMenu {
  titulo: string;
  opciones: OpcionMenu[];
}

const TODOS = [ROLES.ADMIN, ROLES.CASHIER, ROLES.WAREHOUSE];
const ADMIN_CAJERO = [ROLES.ADMIN, ROLES.CASHIER];
const ADMIN_BODEGA = [ROLES.ADMIN, ROLES.WAREHOUSE];
const SOLO_ADMIN = [ROLES.ADMIN];
const COMPRAS = [ROLES.ADMIN, ROLES.BUYER];
const COMPRAS_BODEGA = [ROLES.ADMIN, ROLES.BUYER, ROLES.WAREHOUSE];

export const RECIBEN_COMPRAS: string[] = ADMIN_BODEGA;

export const MENU: GrupoMenu[] = [
  {
    titulo: 'Ventas',
    opciones: [
      { titulo: 'Nueva venta', ruta: '/nueva-venta', escribir: ADMIN_CAJERO, ver: ADMIN_CAJERO },
      { titulo: 'Pedidos', ruta: '/pedidos', escribir: [], ver: TODOS },
      { titulo: 'Detalle de pedidos', ruta: '/detalle-pedidos', escribir: [], ver: TODOS },
      { titulo: 'Comprobantes', ruta: '/comprobantes', escribir: SOLO_ADMIN, ver: TODOS },
      { titulo: 'Reclamos', ruta: '/reclamos', escribir: ADMIN_CAJERO, ver: ADMIN_CAJERO },
      { titulo: 'Clientes', ruta: '/clientes', escribir: ADMIN_CAJERO, ver: ADMIN_CAJERO },
    ],
  },
  {
    titulo: 'Inventario',
    opciones: [
      { titulo: 'Productos', ruta: '/productos', escribir: SOLO_ADMIN, ver: ADMIN_BODEGA },
      { titulo: 'Proveedores', ruta: '/proveedores', escribir: SOLO_ADMIN, ver: ADMIN_BODEGA },
      { titulo: 'Detalle de proveedores', ruta: '/detalle-proveedores', escribir: SOLO_ADMIN, ver: ADMIN_BODEGA },
      { titulo: 'Órdenes de compra', ruta: '/ordenes-compra', escribir: COMPRAS, ver: COMPRAS_BODEGA },
    ],
  },
  {
    titulo: 'Administración',
    opciones: [
      { titulo: 'Empleados', ruta: '/empleados', escribir: SOLO_ADMIN, ver: SOLO_ADMIN },
      { titulo: 'Cajas', ruta: '/cajas', escribir: SOLO_ADMIN, ver: SOLO_ADMIN },
      { titulo: 'Usuarios', ruta: '/usuarios', escribir: SOLO_ADMIN, ver: SOLO_ADMIN },
    ],
  },
];

const opcion = (ruta: string) => MENU.flatMap((g) => g.opciones).find((o) => o.ruta === ruta)!;

export const rolesVer = (ruta: string) => ({ roles: opcion(ruta).ver });
export const rolesEscribir = (ruta: string) => ({ roles: opcion(ruta).escribir });
