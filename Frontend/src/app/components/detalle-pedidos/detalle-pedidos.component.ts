import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DataService } from '../../Services/data.service';

@Component({
  selector: 'app-detalle-pedidos',
  standalone: false,
  templateUrl: './detalle-pedidos.component.html',
  styleUrl: './detalle-pedidos.component.css',
})
export class DetallePedidosComponent implements OnInit {
  TUser: any = [];
  filterPost = '';
  Pedidolist: any = [];
  Productolist: any = [];
  Clientelist: any = [];
  Empleadolist: any = [];
  Comprobantelist: any = [];
  filtroPedido: number | null = null;

  constructor(
    private Data: DataService,
    private activatedRoute: ActivatedRoute,
    private router: Router,
  ) {}

  ngOnInit(): void {
    const pedido = this.activatedRoute.snapshot.queryParams['pedido'];
    this.filtroPedido = pedido ? Number(pedido) : null;
    this.getDropListPedidos();
    this.Data.getDropListProductos().subscribe((data: any) => (this.Productolist = data));
    this.Data.getDropListClientes().subscribe((data: any) => (this.Clientelist = data));
    this.Data.getDropListEmpleados().subscribe((data: any) => (this.Empleadolist = data));
    this.Data.getAll('/receipts').subscribe((data: any) => (this.Comprobantelist = data));
    this.getUser();
  }

  get pedidoActual() {
    return this.Pedidolist.find((p: any) => p.id_pedido === this.filtroPedido);
  }

  get comprobanteActual(): any {
    return this.Comprobantelist.find((c: any) => c.id_pedido === this.filtroPedido);
  }

  get anulado(): boolean {
    return this.comprobanteActual?.estado === 'anulado';
  }

  get clienteActual(): string {
    const c = this.Clientelist.find((x: any) => x.dni_cliente === this.pedidoActual?.dni_cliente);
    return c ? c.nombre + ' ' + c.apellido : this.pedidoActual?.dni_cliente ?? '';
  }

  get empleadoActual(): string {
    const e = this.Empleadolist.find((x: any) => x.id_empleado === this.pedidoActual?.id_empleado);
    return e ? e.nombre + ' ' + e.apellidos : '';
  }

  get unidadesPedido(): number {
    return this.detallesFiltrados.reduce((s: number, d: any) => s + d.cantidad, 0);
  }

  getDropListPedidos() {
    this.Data.getDropListPedidos().subscribe((data: any) => (this.Pedidolist = data));
  }

  getUser() {
    this.Data.getAll('/order-details').subscribe({
      next: (res) => (this.TUser = res),
      error: (err) => console.error(err),
    });
  }

  get detallesFiltrados() {
    if (!this.filtroPedido) return this.TUser;
    return this.TUser.filter((d: any) => d.id_pedido === this.filtroPedido);
  }

  get totalPedido(): number {
    return this.Pedidolist.find((p: any) => p.id_pedido === this.filtroPedido)?.total ?? 0;
  }

  cambiarFiltro() {
    this.router.navigate([], { queryParams: { pedido: this.filtroPedido || null } });
  }

  producto(id: number) {
    return this.Productolist.find((p: any) => p.id_producto === id);
  }

  textoBusqueda = (d: any) => [d.id_pedido, this.producto(d.id_producto)?.nombre, d.cantidad, d.sub_total].join(' ');
}
