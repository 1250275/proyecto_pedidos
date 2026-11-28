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
  puedeEscribir = false;
  esAdmin = false;

  constructor(private Data: DataService, private auth: AuthService, private router: Router) {}

  ngOnInit(): void {
    this.puedeEscribir = this.auth.puedeEscribir('/comprobantes');
    this.esAdmin = this.auth.esAdmin;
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

  pedido(id: number) {
    return this.Pedidolist.find((p: any) => p.id_pedido === id);
  }

  nombreCliente(id: number): string {
    const dni = this.pedido(id)?.dni_cliente;
    const c = this.Clientelist.find((x: any) => x.dni_cliente === dni);
    return c ? c.nombre + ' ' + c.apellido : dni ?? '';
  }

  textoBusqueda = (c: any) =>
    [c.codigo_comprobante, c.id_pedido, this.pedido(c.id_pedido)?.fecha_hora, this.nombreCliente(c.id_pedido)].join(' ');

  VerDetalle(id: number) {
    this.router.navigate(['/detalle-pedidos'], { queryParams: { pedido: id } });
  }

  EliminarData(codigo: string, event: Event) {
    event.stopPropagation();
    if (!confirm('¿Desea eliminar el comprobante ' + codigo + '?')) return;
    this.Data.delete(codigo, '/receipts').subscribe({
      next: () => {
        alert('Registro Eliminado');
        this.getUser();
      },
      error: (err) => alert(err),
    });
  }
}
