import { Component, OnInit } from '@angular/core';
import { NgForm } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { caja } from '../../Interfaces/user';
import { DataService } from '../../Services/data.service';

@Component({
  selector: 'app-cajas-edit',
  standalone: false,
  templateUrl: './cajas-edit.component.html',
  styleUrl: './cajas-edit.component.css',
})
export class CajasEditComponent implements OnInit {
  user: caja = {
    id_caja: null,
    monto_dinero: null,
    id_empleado: null,
  };
  Empleadolist: any = [];
  Cajalist: any = [];

  constructor(private Data: DataService, private router: Router, private activatedRoute: ActivatedRoute) {}

  ngOnInit(): void {
    this.Data.getDropListEmpleados().subscribe((data: any) => (this.Empleadolist = data));
    this.Data.getDropListCajas().subscribe((data: any) => (this.Cajalist = data));
    const params = this.activatedRoute.snapshot.params;
    if (params['id']) {
      this.Data.getOne(params['id'], '/drawers').subscribe({
        next: (res) => (this.user = res),
        error: (err) => {
          alert(err);
          this.router.navigate(['/cajas']);
        },
      });
    }
  }

  cajaDe(idEmpleado: number): number | null {
    const c = this.Cajalist.find((x: any) => x.id_empleado === idEmpleado && x.id_caja !== this.user.id_caja);
    return c ? c.id_caja : null;
  }

  updateUser(f: NgForm) {
    if (f.invalid) return;
    const cambios = { monto_dinero: this.user.monto_dinero, id_empleado: this.user.id_empleado };
    this.Data.update(this.user.id_caja!, cambios, '/drawers').subscribe({
      next: () => {
        alert('Registro Actualizado');
        this.router.navigate(['/cajas']);
      },
      error: (err) => alert(err),
    });
  }
}
