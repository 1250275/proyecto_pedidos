import { Component, OnInit } from '@angular/core';
import { DataService } from '../../Services/data.service';
import { AuthService } from '../../Services/auth.service';
import { rolesVer } from '../../constants/roles';

@Component({
  selector: 'app-pedidos',
  standalone: false,
  templateUrl: './pedidos.component.html',
  styleUrl: './pedidos.component.css',
})
export class PedidosComponent implements OnInit {
  TUser: any = [];
  filterPost = '';
  Clientelist: any = [];
  Empleadolist: any = [];
  puedeEscribir = false;
  puedeVender = false;
  esAdmin = false;

  constructor(private Data: DataService, private auth: AuthService) {}

  ngOnInit(): void {
    this.puedeEscribir = this.auth.puedeEscribir('/pedidos');
    this.puedeVender = this.auth.tieneRol(rolesVer('/nueva-venta').roles);
    this.esAdmin = this.auth.esAdmin;
    this.Data.getDropListClientes().subscribe((data: any) => (this.Clientelist = data));
    this.Data.getDropListEmpleados().subscribe((data: any) => (this.Empleadolist = data));
    this.getUser();
  }

  getUser() {
    this.Data.getAll('/orders').subscribe({
      next: (res) => (this.TUser = res),
      error: (err) => console.error(err),
    });
  }

  get totalVendido(): number {
    return this.TUser.reduce((s: number, p: any) => s + Number(p.total), 0);
  }

  nombreCliente(dni: string): string {
    const c = this.Clientelist.find((x: any) => x.dni_cliente === dni);
    return c ? c.nombre + ' ' + c.apellido : dni;
  }

  nombreEmpleado(id: number): string {
    const e = this.Empleadolist.find((x: any) => x.id_empleado === id);
    return e ? e.nombre + ' ' + e.apellidos : String(id);
  }

  textoBusqueda = (p: any) =>
    [p.id_pedido, p.fecha_hora, p.dni_cliente, this.nombreCliente(p.dni_cliente), this.nombreEmpleado(p.id_empleado), p.total].join(' ');

  EliminarData(id: number) {
    if (!confirm('¿Desea eliminar el pedido No. ' + id + '? Se devolverá el stock de sus productos y su total se restará de la caja.')) return;
    this.Data.delete(id, '/orders').subscribe({
      next: () => {
        alert('Registro Eliminado');
        this.getUser();
      },
      error: (err) => alert(err),
    });
  }
}
