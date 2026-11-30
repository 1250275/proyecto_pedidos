import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { orden_compra } from '../../Interfaces/user';
import { DataService } from '../../Services/data.service';
import { AuthService } from '../../Services/auth.service';
import { RECIBEN_COMPRAS } from '../../constants/roles';
import { ESTADOS_OC } from '../../constants/precios';

@Component({
  selector: 'app-ordenes-compra',
  standalone: false,
  templateUrl: './ordenes-compra.component.html',
  styleUrl: './ordenes-compra.component.css',
})
export class OrdenesCompraComponent implements OnInit {
  TUser: orden_compra[] = [];
  filterPost = '';
  estado = '';
  puedeEscribir = false;
  puedeRecibir = false;
  esAdmin = false;
  readonly estados = ESTADOS_OC;

  constructor(private Data: DataService, private auth: AuthService, private router: Router) {}

  ngOnInit(): void {
    this.puedeEscribir = this.auth.puedeEscribir('/ordenes-compra');
    this.puedeRecibir = this.auth.tieneRol(RECIBEN_COMPRAS);
    this.esAdmin = this.auth.esAdmin;
    this.getUser();
  }

  getUser() {
    this.Data.getAll('/purchase-orders').subscribe({
      next: (res) => (this.TUser = res),
      error: (err) => console.error(err),
    });
  }

  get ordenesFiltradas(): orden_compra[] {
    return this.estado ? this.TUser.filter((o) => o.estado === this.estado) : this.TUser;
  }

  contar(estado: string): number {
    return this.TUser.filter((o) => o.estado === estado).length;
  }

  get totalPendiente(): number {
    return this.TUser.filter((o) => o.estado === 'pendiente' || o.estado === 'aprobada').reduce((s, o) => s + Number(o.total), 0);
  }

  puedeAnular(o: orden_compra): boolean {
    return (this.puedeEscribir || this.esAdmin) && (o.estado === 'pendiente' || o.estado === 'aprobada' || (o.estado === 'recibida' && this.esAdmin));
  }

  textoBusqueda = (o: orden_compra) =>
    [o.id_orden_compra, o.fecha_creacion, o.nombre_proveedor, o.nombre_empleado, o.estado, o.total, o.observaciones].join(' ');

  Ver(id: number) {
    this.router.navigate(['/ordenes-compra', id]);
  }

  Recibir(o: orden_compra, event: Event) {
    event.stopPropagation();
    if (!confirm('¿Confirma que llegó la mercadería de la orden No. ' + o.id_orden_compra + ' (' + o.unidades +
      ' unidades de ' + o.nombre_proveedor + ')?\nSe sumará al stock y se aplicarán los precios aprobados.')) return;
    this.Data.save({}, '/purchase-orders/' + o.id_orden_compra + '/receive').subscribe({
      next: (res) => {
        alert('Mercadería recibida: ' + res.unidades + ' unidades agregadas al inventario');
        this.getUser();
      },
      error: (err) => alert(err),
    });
  }

  Anular(o: orden_compra, event: Event) {
    event.stopPropagation();
    const aviso = o.estado === 'recibida'
      ? '\nLa mercadería ya se recibió: sus unidades se retirarán del stock.'
      : '';
    const motivo = prompt('Anular la orden de compra No. ' + o.id_orden_compra + '.' + aviso + '\n\nEscriba el motivo:');
    if (motivo === null) return;
    if (motivo.trim().length < 5) {
      alert('El motivo debe tener al menos 5 caracteres');
      return;
    }
    this.Data.save({ motivo: motivo.trim() }, '/purchase-orders/' + o.id_orden_compra + '/void').subscribe({
      next: () => {
        alert('Orden de compra anulada');
        this.getUser();
      },
      error: (err) => alert(err),
    });
  }
}
