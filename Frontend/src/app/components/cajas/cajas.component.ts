import { Component, OnInit } from '@angular/core';
import { NgForm } from '@angular/forms';
import { caja } from '../../Interfaces/user';
import { DataService } from '../../Services/data.service';
import { AuthService } from '../../Services/auth.service';

@Component({
  selector: 'app-cajas',
  standalone: false,
  templateUrl: './cajas.component.html',
  styleUrl: './cajas.component.css',
})
export class CajasComponent implements OnInit {
  TUser: any = [];
  filterPost = '';
  user: caja = this.nuevaCaja();
  Empleadolist: any = [];
  puedeEscribir = false;
  esAdmin = false;

  constructor(private Data: DataService, private auth: AuthService) {}

  ngOnInit(): void {
    this.puedeEscribir = this.auth.puedeEscribir('/cajas');
    this.esAdmin = this.auth.esAdmin;
    this.Data.getDropListEmpleados().subscribe((data: any) => (this.Empleadolist = data));
    this.getUser();
  }

  nuevaCaja(): caja {
    return { id_caja: null, monto_dinero: null, id_empleado: null };
  }

  getUser() {
    this.Data.getAll('/drawers').subscribe({
      next: (res) => (this.TUser = res),
      error: (err) => console.error(err),
    });
  }

  tieneCaja(idEmpleado: number): boolean {
    return this.TUser.some((c: any) => c.id_empleado === idEmpleado);
  }

  get sinAsignar(): number {
    return this.TUser.filter((c: any) => !c.id_empleado).length;
  }

  AgregarValor(f: NgForm) {
    if (f.invalid) return;
    const nueva = { monto_dinero: this.user.monto_dinero, id_empleado: this.user.id_empleado };
    this.Data.save(nueva, '/drawers').subscribe({
      next: () => {
        alert('Registro Almacenado');
        f.resetForm(this.nuevaCaja());
        this.getUser();
      },
      error: (err) => alert(err),
    });
  }

  EliminarData(id: number) {
    if (!confirm('¿Desea eliminar la caja ' + id + '?')) return;
    this.Data.delete(id, '/drawers').subscribe({
      next: () => {
        alert('Registro Eliminado');
        this.getUser();
      },
      error: (err) => alert(err),
    });
  }
}
