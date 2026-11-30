import { Component, OnInit } from '@angular/core';
import { NgForm } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { producto } from '../../Interfaces/user';
import { DataService } from '../../Services/data.service';
import { MARGEN_MINIMO, MARGEN_SUGERIDO, margen, precioSugerido } from '../../constants/precios';

@Component({
  selector: 'app-productos-edit',
  standalone: false,
  templateUrl: './productos-edit.component.html',
  styleUrl: './productos-edit.component.css',
})
export class ProductosEditComponent implements OnInit {
  user: producto = {
    id_producto: null,
    nombre: null,
    marca: null,
    categoria: null,
    precio_compra: null,
    precio_venta: null,
    stock: null,
    stock_limite: null,
    descripcion: null,
  };

  categorias: string[] = [];
  categoriaSel = '';
  nuevaCategoria = '';
  readonly NUEVA = '__nueva__';
  readonly margenSugerido = MARGEN_SUGERIDO;
  readonly margenMinimo = MARGEN_MINIMO;
  tenia_precio = true;

  constructor(private Data: DataService, private router: Router, private activatedRoute: ActivatedRoute) {}

  ngOnInit(): void {
    this.cargarCategorias();
    const params = this.activatedRoute.snapshot.params;
    if (params['id']) {
      this.Data.getOne(params['id'], '/products').subscribe({
        next: (res) => {
          this.user = res;
          this.categoriaSel = res.categoria;
          this.tenia_precio = res.precio_venta != null;
        },
        error: (err) => {
          alert(err);
          this.router.navigate(['/productos']);
        },
      });
    }
  }

  cargarCategorias() {
    this.Data.getAll('/products').subscribe({
      next: (res) => (this.categorias = [...new Set<string>(res.map((p: any) => p.categoria))].sort()),
      error: (err) => console.error(err),
    });
  }

  categoriaElegida(): string {
    if (this.categoriaSel !== this.NUEVA) return this.categoriaSel;
    const nueva = this.nuevaCategoria.trim();
    return this.categorias.find((c) => c.toLowerCase() === nueva.toLowerCase()) ?? nueva;
  }

  get sugerido(): number {
    return precioSugerido(Number(this.user.precio_compra));
  }

  get margenActual(): number | null {
    const v = this.user.precio_venta;
    return v == null || String(v) === '' ? null : margen(v, this.user.precio_compra);
  }

  usarSugerido() {
    this.user.precio_venta = this.sugerido;
  }

  updateUser(f: NgForm) {
    if (f.invalid) return;
    const sinPrecio = this.user.precio_venta == null || String(this.user.precio_venta) === '';
    if (!sinPrecio && !(Number(this.user.precio_venta) > 0)) {
      alert('El precio de venta debe ser mayor que 0');
      return;
    }
    if (this.user.precio_compra != null && Number(this.user.precio_venta) < Number(this.user.precio_compra)) {
      alert('El precio de venta no puede ser menor que el precio de compra');
      return;
    }
    this.user.categoria = this.categoriaElegida();
    const { id_producto, stock, precio_compra, ...cambios } = this.user;
    if (sinPrecio) delete cambios.precio_venta;
    else if (this.margenActual !== null && this.margenActual < MARGEN_MINIMO &&
      !confirm('El margen queda en ' + Math.round(this.margenActual * 1000) / 10 + ' %, menor al ' + MARGEN_MINIMO * 100 + ' %. ¿Guardar de todos modos?')) return;
    this.Data.update(id_producto!, cambios, '/products').subscribe({
      next: () => {
        alert('Registro Actualizado');
        this.router.navigate(['/productos']);
      },
      error: (err) => alert(err),
    });
  }
}
