import { Component, OnInit } from '@angular/core';
import { forkJoin, of, catchError } from 'rxjs';
import { AuthService } from '../../Services/auth.service';
import { DataService } from '../../Services/data.service';
import { GrupoMenu, rolesVer } from '../../constants/roles';

interface Dia {
  fecha: string;
  etiqueta: string;
  total: number;
  pedidos: number;
  altura: number;
}

@Component({
  selector: 'app-inicio',
  standalone: false,
  templateUrl: './inicio.component.html',
  styleUrl: './inicio.component.css',
})
export class InicioComponent implements OnInit {
  grupos: GrupoMenu[] = [];
  verVentas = false;
  verInventario = false;
  verCompras = false;
  puedeVender = false;
  esAdmin = false;
  cargando = true;

  ventasHoy = 0;
  pedidosHoy = 0;
  ventasMes = 0;
  pedidosMes = 0;
  ticketPromedio = 0;
  dias: Dia[] = [];
  maximoDia = 0;
  masVendidos: { nombre: string; unidades: number; total: number; ancho: number }[] = [];
  ultimasVentas: any[] = [];

  productos = 0;
  unidadesStock = 0;
  valorInventario = 0;
  stockBajo: any[] = [];
  dineroCajas = 0;
  comprasPendientes = 0;
  comprasPorAprobar = 0;
  montoPorRecibir = 0;

  private clientes: any[] = [];

  constructor(public auth: AuthService, private Data: DataService) {}

  ngOnInit(): void {
    this.grupos = this.auth.menuPermitido();
    this.verVentas = this.auth.tieneRol(rolesVer('/pedidos').roles);
    this.verInventario = this.auth.tieneRol(rolesVer('/productos').roles);
    this.verCompras = this.auth.tieneRol(rolesVer('/ordenes-compra').roles);
    this.puedeVender = this.auth.tieneRol(rolesVer('/nueva-venta').roles);
    this.esAdmin = this.auth.esAdmin;

    const vacio = of([] as any[]);
    const pedir = (ruta: string, usar: boolean) => (usar ? this.Data.getAll(ruta).pipe(catchError(() => vacio)) : vacio);

    forkJoin({
      pedidos: pedir('/orders', this.verVentas),
      detalles: pedir('/order-details', this.verVentas),
      productos: pedir('/products', true),
      clientes: pedir('/customers', this.verVentas),
      cajas: pedir('/drawers', this.esAdmin),
      compras: pedir('/purchase-orders', this.verCompras),
    }).subscribe((r) => {
      const pendientes = r.compras.filter((o: any) => o.estado === 'pendiente' || o.estado === 'aprobada');
      this.comprasPendientes = pendientes.length;
      this.comprasPorAprobar = r.compras.filter((o: any) => o.estado === 'pendiente').length;
      this.montoPorRecibir = pendientes.reduce((s: number, o: any) => s + Number(o.total), 0);
      this.clientes = r.clientes;
      this.calcularVentas(r.pedidos, r.detalles, r.productos);
      this.calcularInventario(r.productos);
      this.dineroCajas = r.cajas.reduce((s: number, c: any) => s + Number(c.monto_dinero), 0);
      this.cargando = false;
    });
  }

  private clave(fecha: Date): string {
    const d = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000);
    return d.toISOString().slice(0, 10);
  }

  private calcularVentas(todos: any[], detallesTodos: any[], productos: any[]) {
    const pedidos = todos.filter((p) => p.estado !== 'anulado');
    const vigentes = new Set(pedidos.map((p) => p.id_pedido));
    const detalles = detallesTodos.filter((d) => vigentes.has(d.id_pedido));
    const hoy = this.clave(new Date());
    const mes = hoy.slice(0, 7);
    const porDia = new Map<string, { total: number; pedidos: number }>();

    for (const p of pedidos) {
      const dia = String(p.fecha_hora).slice(0, 10);
      const total = Number(p.total);
      const acumulado = porDia.get(dia) ?? { total: 0, pedidos: 0 };
      porDia.set(dia, { total: acumulado.total + total, pedidos: acumulado.pedidos + 1 });
      if (dia === hoy) {
        this.ventasHoy += total;
        this.pedidosHoy++;
      }
      if (dia.startsWith(mes)) {
        this.ventasMes += total;
        this.pedidosMes++;
      }
    }
    this.ticketPromedio = this.pedidosMes ? this.ventasMes / this.pedidosMes : 0;

    const dias: Dia[] = [];
    for (let i = 29; i >= 0; i--) {
      const f = new Date();
      f.setDate(f.getDate() - i);
      const k = this.clave(f);
      const v = porDia.get(k) ?? { total: 0, pedidos: 0 };
      dias.push({
        fecha: f.toLocaleDateString('es-HN', { weekday: 'short', day: 'numeric', month: 'short' }),
        etiqueta: f.toLocaleDateString('es-HN', { day: 'numeric', month: 'short' }),
        total: v.total,
        pedidos: v.pedidos,
        altura: 0,
      });
    }
    this.maximoDia = Math.max(0, ...dias.map((d) => d.total));
    dias.forEach((d) => (d.altura = this.maximoDia ? (d.total / this.maximoDia) * 100 : 0));
    this.dias = dias;

    const porProducto = new Map<number, { unidades: number; total: number }>();
    for (const d of detalles) {
      const a = porProducto.get(d.id_producto) ?? { unidades: 0, total: 0 };
      porProducto.set(d.id_producto, { unidades: a.unidades + d.cantidad, total: a.total + Number(d.sub_total) });
    }
    const top = [...porProducto.entries()]
      .map(([id, v]) => ({ nombre: productos.find((p) => p.id_producto === id)?.nombre ?? 'Producto ' + id, ...v, ancho: 0 }))
      .sort((a, b) => b.unidades - a.unidades)
      .slice(0, 5);
    const maxUnidades = top[0]?.unidades ?? 0;
    top.forEach((t) => (t.ancho = maxUnidades ? (t.unidades / maxUnidades) * 100 : 0));
    this.masVendidos = top;

    this.ultimasVentas = [...pedidos].sort((a, b) => String(b.fecha_hora).localeCompare(String(a.fecha_hora))).slice(0, 5);
  }

  private calcularInventario(productos: any[]) {
    this.productos = productos.length;
    this.unidadesStock = productos.reduce((s, p) => s + Number(p.stock), 0);
    this.valorInventario = productos.reduce((s, p) => s + Number(p.stock) * Number(p.precio_compra), 0);
    this.stockBajo = productos
      .filter((p) => Number(p.stock) <= Number(p.stock_limite))
      .sort((a, b) => a.stock - b.stock);
  }

  get diasConVenta(): number {
    return this.dias.filter((d) => d.total > 0).length;
  }

  nombreCliente(dni: string): string {
    const c = this.clientes.find((x) => x.dni_cliente === dni);
    return c ? c.nombre + ' ' + c.apellido : dni;
  }

  get saludo(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
  }

  get fechaHoy(): string {
    const f = new Date().toLocaleDateString('es-HN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return f.charAt(0).toUpperCase() + f.slice(1);
  }

  private readonly iconos: Record<string, string> = {
    'Nueva venta': 'add_shopping_cart',
    'Pedidos': 'shopping_bag',
    'Detalle de pedidos': 'list_alt',
    'Comprobantes': 'receipt_long',
    'Reclamos': 'report_problem',
    'Clientes': 'group',
    'Productos': 'inventory_2',
    'Proveedores': 'local_shipping',
    'Detalle de proveedores': 'sell',
    'Empleados': 'badge',
    'Cajas': 'point_of_sale',
    'Usuarios': 'manage_accounts',
    'Órdenes de compra': 'assignment',
  };

  icono(titulo: string): string {
    return this.iconos[titulo] ?? 'folder';
  }

  soloConsulta(roles: string[]): boolean {
    return !this.auth.tieneRol(roles);
  }
}
