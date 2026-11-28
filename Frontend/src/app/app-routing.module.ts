import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './components/login/login.component';
import { InicioComponent } from './components/inicio/inicio.component';
import { CajasComponent } from './components/cajas/cajas.component';
import { CajasEditComponent } from './components/cajas-edit/cajas-edit.component';
import { EmpleadosComponent } from './components/empleados/empleados.component';
import { EmpleadosEditComponent } from './components/empleados-edit/empleados-edit.component';
import { ClientesComponent } from './components/clientes/clientes.component';
import { ClientesEditComponent } from './components/clientes-edit/clientes-edit.component';
import { ProductosComponent } from './components/productos/productos.component';
import { ProductosEditComponent } from './components/productos-edit/productos-edit.component';
import { ProveedoresComponent } from './components/proveedores/proveedores.component';
import { ProveedoresEditComponent } from './components/proveedores-edit/proveedores-edit.component';
import { PedidosComponent } from './components/pedidos/pedidos.component';
import { PedidosEditComponent } from './components/pedidos-edit/pedidos-edit.component';
import { DetallePedidosComponent } from './components/detalle-pedidos/detalle-pedidos.component';
import { DetallePedidosEditComponent } from './components/detalle-pedidos-edit/detalle-pedidos-edit.component';
import { ComprobantesComponent } from './components/comprobantes/comprobantes.component';
import { ComprobantesEditComponent } from './components/comprobantes-edit/comprobantes-edit.component';
import { ReclamosComponent } from './components/reclamos/reclamos.component';
import { ReclamosEditComponent } from './components/reclamos-edit/reclamos-edit.component';
import { DetalleProveedoresComponent } from './components/detalle-proveedores/detalle-proveedores.component';
import { DetalleProveedoresEditComponent } from './components/detalle-proveedores-edit/detalle-proveedores-edit.component';
import { UsuariosComponent } from './components/usuarios/usuarios.component';
import { UsuariosEditComponent } from './components/usuarios-edit/usuarios-edit.component';
import { NuevaVentaComponent } from './components/nueva-venta/nueva-venta.component';
import { authGuard, loginGuard } from './guards/auth.guard';
import { rolesEscribir, rolesVer } from './constants/roles';

const ver = (ruta: string) => ({ canActivate: [authGuard], data: rolesVer(ruta) });
const escribir = (ruta: string) => ({ canActivate: [authGuard], data: rolesEscribir(ruta) });

const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [loginGuard] },
  { path: 'inicio', component: InicioComponent, canActivate: [authGuard] },

  { path: 'cajas', component: CajasComponent, ...ver('/cajas') },
  { path: 'cajas/edit/:id', component: CajasEditComponent, ...escribir('/cajas') },
  { path: 'empleados', component: EmpleadosComponent, ...ver('/empleados') },
  { path: 'empleados/edit/:id', component: EmpleadosEditComponent, ...escribir('/empleados') },
  { path: 'clientes', component: ClientesComponent, ...ver('/clientes') },
  { path: 'clientes/edit/:id', component: ClientesEditComponent, ...escribir('/clientes') },
  { path: 'productos', component: ProductosComponent, ...ver('/productos') },
  { path: 'productos/edit/:id', component: ProductosEditComponent, ...escribir('/productos') },
  { path: 'proveedores', component: ProveedoresComponent, ...ver('/proveedores') },
  { path: 'proveedores/edit/:id', component: ProveedoresEditComponent, ...escribir('/proveedores') },

  { path: 'nueva-venta', component: NuevaVentaComponent, ...ver('/nueva-venta') },
  { path: 'pedidos', component: PedidosComponent, ...ver('/pedidos') },
  { path: 'pedidos/edit/:id', component: PedidosEditComponent, ...escribir('/pedidos') },
  { path: 'detalle-pedidos', component: DetallePedidosComponent, ...ver('/detalle-pedidos') },
  { path: 'detalle-pedidos/edit/:pedido/:producto', component: DetallePedidosEditComponent, ...escribir('/detalle-pedidos') },
  { path: 'comprobantes', component: ComprobantesComponent, ...ver('/comprobantes') },
  { path: 'comprobantes/edit/:id', component: ComprobantesEditComponent, ...escribir('/comprobantes') },
  { path: 'reclamos', component: ReclamosComponent, ...ver('/reclamos') },
  { path: 'reclamos/edit/:id', component: ReclamosEditComponent, ...escribir('/reclamos') },
  { path: 'detalle-proveedores', component: DetalleProveedoresComponent, ...ver('/detalle-proveedores') },
  { path: 'detalle-proveedores/edit/:producto/:proveedor', component: DetalleProveedoresEditComponent, ...escribir('/detalle-proveedores') },
  { path: 'usuarios', component: UsuariosComponent, ...ver('/usuarios') },
  { path: 'usuarios/edit/:id', component: UsuariosEditComponent, ...escribir('/usuarios') },

  { path: '', redirectTo: 'inicio', pathMatch: 'full' },
  { path: '**', redirectTo: 'inicio' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
