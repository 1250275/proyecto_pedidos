import { Component, OnInit } from '@angular/core';
import { NgForm } from '@angular/forms';
import { producto } from '../../Interfaces/user';
import { DataService } from '../../Services/data.service';
import { AuthService } from '../../Services/auth.service';

@Component({
  selector: 'app-productos',
  standalone: false,
  templateUrl: './productos.component.html',
  styleUrl: './productos.component.css',
})
export class ProductosComponent implements OnInit {
  TUser: any = [];
  filterPost = '';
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
  puedeEscribir = false;
  esAdmin = false;

  constructor(private Data: DataService, private auth: AuthService) {}

  ngOnInit(): void {
    this.puedeEscribir = this.auth.puedeEscribir('/productos');
    this.esAdmin = this.auth.esAdmin;
    this.getUser();
  }

  getUser() {
    this.Data.getAll('/products').subscribe({
      next: (res) => {
        this.TUser = res;
        this.categorias = [...new Set<string>(res.map((p: any) => p.categoria))].sort();
      },
      error: (err) => console.error(err),
    });
  }

  AgregarValor(f: NgForm) {
    if (f.invalid) return;
    const sinPrecio = this.user.precio_venta == null || String(this.user.precio_venta) === '';
    if (!sinPrecio && !(Number(this.user.precio_venta) > 0)) {
      alert('El precio de venta debe ser mayor que 0');
      return;
    }
    this.user.categoria = this.categoriaElegida();
    const { id_producto, stock, precio_compra, ...nuevo } = this.user;
    if (sinPrecio) nuevo.precio_venta = null;
    this.Data.save(nuevo, '/products').subscribe({
      next: () => {
        alert('Registro Almacenado');
        f.resetForm();
        this.categoriaSel = '';
        this.nuevaCategoria = '';
        this.getUser();
      },
      error: (err) => alert(err),
    });
  }

  categoriaElegida(): string {
    if (this.categoriaSel !== this.NUEVA) return this.categoriaSel;
    const nueva = this.nuevaCategoria.trim();
    return this.categorias.find((c) => c.toLowerCase() === nueva.toLowerCase()) ?? nueva;
  }

  EliminarData(id: number, nombre: string) {
    if (!confirm('¿Desea eliminar el producto ' + nombre + '?')) return;
    this.Data.delete(id, '/products').subscribe({
      next: () => {
        alert('Registro Eliminado');
        this.getUser();
      },
      error: (err) => alert(err),
    });
  }
}
