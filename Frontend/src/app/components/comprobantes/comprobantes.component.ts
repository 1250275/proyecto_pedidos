import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { DataService } from '../../Services/data.service';
import { AuthService } from '../../Services/auth.service';

@Component({
  selector: 'app-comprobantes',
  standalone: false,
  templateUrl: './comprobantes.component.html',
  styleUrl: './comprobantes.component.css',
})
export class ComprobantesComponent implements OnInit {
  TUser: any = [];
  filterPost = '';
  Pedidolist: any = [];
  Clientelist: any = [];
  puedeAnular = false;

  constructor(private Data: DataService, private auth: AuthService, private router: Router) {}

  ngOnInit(): void {
    this.puedeAnular = this.auth.puedeEscribir('/comprobantes');
    this.Data.getDropListPedidos().subscribe((data: any) => (this.Pedidolist = data));
    this.Data.getDropListClientes().subscribe((data: any) => (this.Clientelist = data));
    this.getUser();
  }

  getUser() {
    this.Data.getAll('/receipts').subscribe({
      next: (res) => (this.TUser = res),
      error: (err) => console.error(err),
    });
  }

  get emitidos(): number {
    return this.TUser.filter((c: any) => c.estado !== 'anulado').length;
  }

  pedido(id: number) {
    return this.Pedidolist.find((p: any) => p.id_pedido === id);
  }

  nombreCliente(id: number): string {
    const dni = this.pedido(id)?.dni_cliente;
    const c = this.Clientelist.find((x: any) => x.dni_cliente === dni);
    return c ? c.nombre + ' ' + c.apellido : dni ?? '';
  }

  textoBusqueda = (c: any) =>
    [c.codigo_comprobante, c.id_pedido, this.pedido(c.id_pedido)?.fecha_hora, this.nombreCliente(c.id_pedido), c.estado].join(' ');

  VerDetalle(id: number) {
    this.router.navigate(['/detalle-pedidos'], { queryParams: { pedido: id } });
  }

  Anular(codigo: string, event: Event) {
    event.stopPropagation();
    const total = this.pedido(this.TUser.find((c: any) => c.codigo_comprobante === codigo)?.id_pedido)?.total;
    const motivo = prompt(
      'Anular el comprobante ' + codigo + (total ? ' por L ' + Number(total).toFixed(2) : '') +
        '.\nLos productos volverán al inventario y el total se restará de la caja.\n\nEscriba el motivo de la anulación:',
    );
    if (motivo === null) return;
    if (motivo.trim().length < 5) {
      alert('El motivo debe tener al menos 5 caracteres');
      return;
    }
    this.Data.save({ motivo: motivo.trim() }, '/receipts/' + codigo + '/void').subscribe({
      next: (res) => {
        alert('Comprobante anulado. Se devolvieron ' + res.unidades_devueltas + ' unidades al inventario y L ' +
          Number(res.monto_devuelto).toFixed(2) + ' salieron de la caja ' + res.id_caja + '.');
        this.getUser();
      },
      error: (err) => alert(err),
    });
  }
}
