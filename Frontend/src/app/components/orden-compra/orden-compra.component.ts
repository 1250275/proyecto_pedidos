import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { detalle_orden_compra, orden_compra } from '../../Interfaces/user';
import { DataService } from '../../Services/data.service';
import { AuthService } from '../../Services/auth.service';
import { RECIBEN_COMPRAS } from '../../constants/roles';

@Component({
  selector: 'app-orden-compra',
  standalone: false,
  templateUrl: './orden-compra.component.html',
  styleUrl: './orden-compra.component.css',
})
export class OrdenCompraComponent implements OnInit {
  orden: orden_compra = { id_proveedor: null, observaciones: null, estado: 'pendiente' };
  lineas: detalle_orden_compra[] = [];
  nueva: detalle_orden_compra = { id_producto: null, cantidad: 1, precio_compra: null };
  Proveedorlist: any[] = [];
  Productolist: any[] = [];
  Ofertas: any[] = [];
  puedeEscribir = false;
  puedeRecibir = false;
  esAdmin = false;
  guardando = false;
  intentoGuardar = false;

  constructor(
    private Data: DataService,
    private auth: AuthService,
    private activatedRoute: ActivatedRoute,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.puedeEscribir = this.auth.puedeEscribir('/ordenes-compra');
    this.puedeRecibir = this.auth.tieneRol(RECIBEN_COMPRAS);
    this.esAdmin = this.auth.esAdmin;
    this.Data.getDropListProveedores().subscribe((data) => (this.Proveedorlist = data));
    this.Data.getAll('/product-suppliers').subscribe((data) => (this.Ofertas = data));
    const id = this.activatedRoute.snapshot.params['id'];
    if (id) this.cargar(id);
    else this.Data.getDropListProductos().subscribe((data) => (this.Productolist = data));
  }

  cargar(id: string | number) {
    this.Data.getDropListProductos().subscribe((data) => (this.Productolist = data));
    this.Data.getOne(id, '/purchase-orders').subscribe({
      next: (res: orden_compra) => {
        this.orden = res;
        this.lineas = (res.detalle ?? []).map((d) => ({ ...d, precio_compra: Number(d.precio_compra) }));
      },
      error: (err) => {
        alert(err);
        this.router.navigate(['/ordenes-compra']);
      },
    });
  }

  get esNueva(): boolean {
    return !this.orden.id_orden_compra;
  }

  get editable(): boolean {
    return this.puedeEscribir && this.orden.estado === 'pendiente';
  }

  get titulo(): string {
    return this.esNueva ? 'Nueva orden de compra' : 'Orden de compra No. ' + this.orden.id_orden_compra;
  }

  get productosDelProveedor(): any[] {
    return this.Ofertas.filter((o) => o.id_proveedor === this.orden.id_proveedor)
      .map((o) => ({ ...this.Productolist.find((p) => p.id_producto === o.id_producto), precio_proveedor: Number(o.precio_proveedor) }))
      .filter((p) => p.id_producto && !this.lineas.some((l) => l.id_producto === p.id_producto))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  producto(id: number | null) {
    return this.Productolist.find((p) => p.id_producto === id);
  }

  precioProveedor(id: number | null): number | null {
    const o = this.Ofertas.find((x) => x.id_proveedor === this.orden.id_proveedor && x.id_producto === id);
    return o ? Number(o.precio_proveedor) : null;
  }

  subtotal(l: detalle_orden_compra): number {
    return (Number(l.cantidad) || 0) * (Number(l.precio_compra) || 0);
  }

  get total(): number {
    return this.lineas.reduce((s, l) => s + this.subtotal(l), 0);
  }

  get unidades(): number {
    return this.lineas.reduce((s, l) => s + (Number(l.cantidad) || 0), 0);
  }

  cambiarProveedor() {
    const quitados = this.lineas.filter((l) => this.precioProveedor(l.id_producto) === null);
    this.lineas = this.lineas
      .filter((l) => this.precioProveedor(l.id_producto) !== null)
      .map((l) => ({ ...l, precio_compra: this.precioProveedor(l.id_producto) }));
    if (quitados.length) {
      alert('Se quitaron de la orden los productos que este proveedor no vende: ' +
        quitados.map((l) => this.producto(l.id_producto)?.nombre ?? l.nombre).join(', '));
    }
    this.nueva = { id_producto: null, cantidad: 1, precio_compra: null };
  }

  elegirProducto() {
    this.nueva.precio_compra = this.precioProveedor(this.nueva.id_producto);
  }

  Agregar() {
    if (!this.nueva.id_producto) return alert('Seleccione el producto');
    if (!Number.isInteger(Number(this.nueva.cantidad)) || Number(this.nueva.cantidad) < 1) {
      return alert('La cantidad debe ser un número entero mayor que 0');
    }
    if (this.nueva.precio_compra == null || Number(this.nueva.precio_compra) < 0) {
      return alert('Digite un precio de compra válido');
    }
    const p = this.producto(this.nueva.id_producto);
    this.lineas = [...this.lineas, { ...this.nueva, nombre: p?.nombre, marca: p?.marca, stock: p?.stock }];
    this.nueva = { id_producto: null, cantidad: 1, precio_compra: null };
  }

  Quitar(id: number | null) {
    this.lineas = this.lineas.filter((l) => l.id_producto !== id);
  }

  lineaInvalida(l: detalle_orden_compra): boolean {
    return !Number.isInteger(Number(l.cantidad)) || Number(l.cantidad) < 1 || l.precio_compra == null || Number(l.precio_compra) < 0;
  }

  Guardar() {
    this.intentoGuardar = true;
    if (!this.orden.id_proveedor) return alert('Seleccione el proveedor');
    if (this.lineas.length === 0) return alert('Agregue al menos un producto');
    if (this.lineas.some((l) => this.lineaInvalida(l))) return alert('Revise las cantidades y precios marcados en rojo');

    const datos = {
      id_proveedor: this.orden.id_proveedor,
      observaciones: this.orden.observaciones,
      productos: this.lineas.map((l) => ({ id_producto: l.id_producto, cantidad: Number(l.cantidad), precio_compra: Number(l.precio_compra) })),
    };
    this.guardando = true;
    const peticion = this.esNueva
      ? this.Data.save(datos, '/purchase-orders')
      : this.Data.update(this.orden.id_orden_compra!, datos, '/purchase-orders');
    peticion.subscribe({
      next: (res) => {
        this.guardando = false;
        alert(this.esNueva ? 'Orden de compra No. ' + res.id + ' registrada como pendiente' : 'Orden de compra actualizada');
        if (this.esNueva) this.router.navigate(['/ordenes-compra', res.id]);
        else this.cargar(this.orden.id_orden_compra!);
      },
      error: (err) => {
        this.guardando = false;
        alert(err);
      },
    });
  }

  Recibir() {
    if (!confirm('¿Confirma que llegó toda la mercadería (' + this.unidades + ' unidades)?\nSe sumará al stock de cada producto.')) return;
    this.Data.save({}, '/purchase-orders/' + this.orden.id_orden_compra + '/receive').subscribe({
      next: (res) => {
        alert('Mercadería recibida: ' + res.unidades + ' unidades agregadas al inventario');
        this.cargar(this.orden.id_orden_compra!);
      },
      error: (err) => alert(err),
    });
  }

  get puedeAnular(): boolean {
    return this.puedeEscribir && (this.orden.estado === 'pendiente' || (this.orden.estado === 'recibida' && this.esAdmin));
  }

  Anular() {
    const aviso = this.orden.estado === 'recibida' ? '\nLa mercadería ya se recibió: sus unidades se retirarán del stock.' : '';
    const motivo = prompt('Anular la orden de compra No. ' + this.orden.id_orden_compra + '.' + aviso + '\n\nEscriba el motivo:');
    if (motivo === null) return;
    if (motivo.trim().length < 5) return alert('El motivo debe tener al menos 5 caracteres');
    this.Data.save({ motivo: motivo.trim() }, '/purchase-orders/' + this.orden.id_orden_compra + '/void').subscribe({
      next: () => {
        alert('Orden de compra anulada');
        this.cargar(this.orden.id_orden_compra!);
      },
      error: (err) => alert(err),
    });
  }
}
