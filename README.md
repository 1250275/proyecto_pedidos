# proyecto_pedidos

Sistema de pedidos para la base de datos `bd_tienda`:

- `Backend/`: NodeJS (Express + MySQL), con inicio de sesión mediante JWT en cookie `httpOnly` y autorización por rol.
- `Frontend/`: Angular 21 con `NgModule`, Bootstrap 5 y Angular Material (menú), con CRUD de todas las tablas, búsqueda y exportación a Excel y PDF.

## Requisitos

- Node.js 20.19, 22.12 o superior (lo que pide Angular 21) y npm
- MySQL 8
- Angular CLI 21 (`npm install -g @angular/cli`)

## Puesta en marcha del backend

1. Ejecutar en MySQL `Backend/database/Estructura_DB.sql` y luego `Backend/database/Ingresar_Datos.sql`.
   - Si la base ya existía antes de agregar usuarios, basta con ejecutar `Backend/database/Agregar_Usuarios.sql` y luego `ALTER TABLE empleado DROP COLUMN credencial;`.
   - Si la base se creó antes de asignar las cajas a empleados y del bloqueo temporal, ejecutar `Backend/database/Actualizar_Cajas_Bloqueo.sql` (agrega `caja.id_empleado` y `usuarios.bloqueado_hasta` sin borrar datos).
   - Si la base se creó antes de las órdenes de compra y la anulación de comprobantes, ejecutar `Backend/database/Actualizar_Compras_Anulacion.sql` (crea `orden_compra` y `detalle_orden_compra`, agrega el estado de anulación a `comprobante`, cambia las llaves foráneas a `RESTRICT` y agrega el rol Comprador con su usuario de prueba, sin borrar datos).
   - Después, si la base se creó antes de la aprobación de órdenes de compra, ejecutar `Backend/database/Actualizar_Aprobacion_Precios.sql` (agrega el estado `aprobada`, el precio de venta aprobado por línea y deja los precios del producto opcionales, sin borrar datos).
2. En `Backend/`, copiar `.env.template` como `.env` y completar los valores (incluido un `JWT_SECRET` largo y aleatorio).
3. `npm install`
4. `npm run dev` (con nodemon) o `npm start`

### Variables de entorno

| Variable | Descripción |
|---|---|
| `PORT` | Puerto del backend (3000) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión a MySQL |
| `JWT_SECRET` | Clave para firmar los tokens (obligatoria) |
| `JWT_EXPIRES_HOURS` | Duración de la sesión en horas (8 por defecto) |
| `CORS_ORIGIN` | Origen del frontend permitido (`http://localhost:4200`) |
| `NODE_ENV` | `production` activa la cookie `Secure` (requiere HTTPS) |

## Puesta en marcha del frontend

Requiere que el backend esté corriendo en `http://localhost:3000`.

1. En `Frontend/`: `npm install`
2. `npm start` y abrir `http://localhost:4200`
3. Iniciar sesión con uno de los usuarios de prueba (ver abajo).

Para generar la versión de producción: `npm run build` (queda en `Frontend/dist/Frontend`).

## Autenticación y roles

- `POST /api/auth/login` guarda el JWT (`id_usuario` y `rol`) en la cookie `httpOnly` `token`.
- Todas las demás rutas requieren sesión. El frontend debe enviar las peticiones con `withCredentials: true`.
- Roles fijos: **Administrador**, **Cajero**, **Bodeguero** y **Comprador**. Cada rol ve y modifica solo sus módulos (ver la tabla); eliminar y administrar usuarios es solo para el Administrador.

Usuarios de prueba:

| Usuario | Contraseña | Rol |
|---|---|---|
| `cmejia` | `Admin2026*` | Administrador |
| `alopez` | `Cajero01*` | Cajero |
| `jmartinez` | `Cajero02*` | Cajero |
| `mhernandez` | `Cajero03*` | Cajero |
| `lramirez` | `Bodega01*` | Bodeguero |
| `psuazo` | `Compras01*` | Comprador |

Accesos por rol (el menú y las rutas del frontend solo muestran lo que cada rol puede ver):

| Rol | Ve | Agrega y actualiza |
|---|---|---|
| **Administrador** | Todo | Todo, excepto registrar o modificar órdenes de compra (las aprueba fijando los precios de venta) y recibir la mercadería; también es el único que elimina y anula comprobantes |
| **Cajero** | Ventas completo (Nueva venta, Pedidos, Detalle de pedidos, Comprobantes, Reclamos) y Clientes | Ventas (desde Nueva venta), Reclamos y Clientes |
| **Bodeguero** | Inventario (Productos, Proveedores, Detalle de proveedores, Órdenes de compra) y el registro de ventas (Pedidos, Detalle de pedidos, Comprobantes) | Es el único que recibe la mercadería de las órdenes de compra aprobadas; lo demás solo consulta |
| **Comprador** | Órdenes de compra (y en el inicio, los productos con stock bajo y las compras pendientes) | Es el único que registra y modifica órdenes de compra; también las anula mientras no se reciban |

Administración (Empleados, Cajas y Usuarios) es solo para el Administrador. Los pedidos y comprobantes solo se crean al registrar una venta en **Nueva venta** y no se editan ni se eliminan.

## Frontend

Angular 21 con `NgModule` (proyecto creado con `ng new Frontend --standalone=false --zoneless=false`), Bootstrap 5 y Angular Material para el menú.

### Funciones

- **Inicio de sesión** con el JWT en cookie `httpOnly`. Al recargar la página la sesión se recupera con `/api/auth/me`; si expira, vuelve al login.
- **Bloqueo temporal**: con 5 contraseñas incorrectas seguidas el usuario espera 15 minutos (se desbloquea solo). El login avisa cuando quedan 2 intentos o menos, y el Administrador puede desbloquearlo antes con el botón **Desbloquear** en Usuarios. El bloqueo no cierra las sesiones ya abiertas.
- **Cajas por empleado**: cada caja se asigna a un empleado en Cajas. En Nueva venta el Cajero vende siempre en su caja (no puede elegir otra); el Administrador puede elegir cualquiera.
- **Menú responsive** (`mat-menu`) con las opciones permitidas para el rol del usuario.
- **Panel de inicio** según el rol: ventas del mes y de hoy, ticket promedio, gráfica de ventas de los últimos 30 días, productos más vendidos, últimas ventas, unidades y valor del inventario, productos con stock bajo y dinero en cajas (solo Administrador).
- **CRUD de las tablas**: formulario para agregar, tabla con botones Actualizar y Eliminar según el rol, y un componente `-edit` por tabla. Pedidos, Detalle de pedidos y Comprobantes son solo consulta: se crean desde Nueva venta.
- **No se elimina lo que está relacionado**: antes de eliminar un cliente, empleado, caja, producto o proveedor, el backend revisa si otro registro lo usa y responde, por ejemplo, "No se puede eliminar este cliente porque tiene 1 pedido y 1 reclamo." En la base todas las llaves foráneas son `ON DELETE RESTRICT`.
- **Listas desplegables** para las llaves foráneas (cliente, empleado, caja, pedido, producto, proveedor, rol). En las tablas se muestran los nombres en lugar de los códigos.
- **Nueva venta (carrito de compras)**, para Administrador y Cajero: catálogo de productos con buscador y filtro por categoría, carrito con cantidades limitadas al stock (se conserva al recargar la página), cliente, caja, efectivo recibido y cambio. Al confirmar, `POST /api/orders/checkout` registra en una sola transacción el pedido, su detalle, el comprobante, el descuento de stock y la suma a la caja. Después se puede imprimir el ticket en PDF (80 mm).
- **Pedidos y Comprobantes**: al seleccionar un comprobante (o el botón Detalle de un pedido) se abre el detalle del pedido con su comprobante, cliente, empleado, caja y total.
- **Anular comprobante** (solo Administrador): los comprobantes no se editan ni se eliminan. Si un pedido se cancela después de facturarse, el botón **Anular** pide el motivo y, en una transacción, devuelve los productos al inventario, resta el total de la caja y marca el comprobante como anulado (con fecha, motivo y quién lo anuló). El pedido queda como historial y el panel de inicio ya no lo cuenta como venta.
- **Órdenes de compra**: es la única forma de que entren productos al inventario. El **Comprador** elige el proveedor, agrega los productos que ese proveedor vende (según Detalle de proveedores, con su precio sugerido) y registra la orden (**por aprobar**). El **Administrador** la aprueba en una **revisión de precios de venta** (no puede cambiar cantidades ni precios de compra, solo el precio de venta): por cada producto ve el costo actual y el nuevo, el precio de venta actual, el margen que quedaría, y un precio sugerido calculado automáticamente (costo + 25 %); se marcan los productos sin precio, los que suben de costo y los que quedan con margen menor al 10 %. Al llegar la mercadería, el **Bodeguero** pulsa **Recibir**: se suma el stock y se aplican el costo y el precio de venta aprobados. Una orden por aprobar o por recibir se puede anular; una recibida solo la anula el Administrador, y eso retira del stock lo que había ingresado.
- **Stock y costo controlados**: en Productos el stock y el precio de compra son de solo lectura. Un producto nuevo inicia con stock 0 y sin precio de compra; al recibir una orden de compra sube el stock y el precio de compra pasa a ser el pagado en esa orden (último costo). El precio de venta es opcional al crear el producto (sin precio no se puede vender) y se fija al aprobar la orden de compra; al editarlo se muestra el precio sugerido y el margen.
- **Buscador** en cada tabla (pipe `filtro`), sin distinguir mayúsculas ni tildes.
- **Exportar a Excel** (`xlsx`) y **Descargar PDF** (`jspdf` + `html2canvas`) de lo que se ve en la tabla, sin la columna de acciones.
- Validación de formularios con Bootstrap y mensajes de error del backend (permisos, registros duplicados, registros en uso, stock insuficiente).

### Estructura (`Frontend/src/app/`)

| Carpeta / archivo | Contenido |
|---|---|
| `Services/data.service.ts` | Servicio genérico: `getAll`, `getOne`, `save`, `update`, `delete` y los `getDropList...` para las listas desplegables |
| `Services/auth.service.ts` | Login, logout, usuario actual y permisos por rol |
| `Services/export.service.ts` | Exportar la tabla a Excel y a PDF, y el ticket de venta |
| `Services/carrito.service.ts` | Estado del carrito de compras (guardado en el navegador por usuario) |
| `interceptors/credentials.interceptor.ts` | Envía la cookie de sesión (`withCredentials`) y vuelve al login si el backend responde 401 |
| `guards/auth.guard.ts` | Protege las rutas; con `data: { roles: [...] }` limita por rol |
| `pipes/filtro.pipe.ts` | Filtro de búsqueda de las tablas |
| `constants/roles.ts` | Roles y opciones del menú con los roles que pueden editar cada tabla |
| `Interfaces/user.ts` | Interfaces de las tablas |
| `components/login`, `inicio`, `navegacion` | Pantalla de login, página de inicio y menú |
| `components/barra-tabla` | Buscador y botones de Excel y PDF que usan todas las tablas |
| `components/encabezado` | Título de cada pantalla con su sección, total de registros y botón Volver |
| `components/<tabla>` y `components/<tabla>-edit` | Listado con formulario y pantalla de actualizar de cada tabla |
| `components/ordenes-compra`, `orden-compra` | Listado de órdenes de compra y pantalla para registrar, modificar, recibir o anular una orden |

Los colores están definidos como variables en `src/styles.css` (principal `#AA0E1B`, encabezado de tabla `#F26440`, filas `#FDEFED`, éxito `#2D8B76`, warning `#AD2B0B`).

Los componentes se generan con los nombres de clase (`ng generate component components/clientes` crea `clientes.component.ts`).

## Endpoints

La documentación completa de cada endpoint (esquemas, acceso por rol, ejemplos y respuestas) está en [Backend/documentation/API.md](Backend/documentation/API.md).

| Recurso | Ruta |
|---|---|
| Autenticación | `/api/auth` (`login`, `logout`, `me`, `change-password`) |
| Usuarios | `/api/users` |
| Roles | `/api/roles` |
| Cajas | `/api/drawers` |
| Empleados | `/api/employees` |
| Clientes | `/api/customers` |
| Productos | `/api/products` |
| Proveedores | `/api/suppliers` |
| Pedidos | `/api/orders` (se crean con `POST /api/orders/checkout`, desde el carrito) |
| Comprobantes | `/api/receipts` (anular: `POST /api/receipts/:id/void`) |
| Reclamos | `/api/complaints` |
| Detalle de pedidos | `/api/order-details/:orderId/:productId` |
| Detalle de proveedores | `/api/product-suppliers/:productId/:supplierId` |
| Órdenes de compra | `/api/purchase-orders` (`/:id/receive` recibir, `/:id/void` anular) |

Las tablas siguen el patrón del curso: `GET /` listar, `GET /:id` obtener, `POST /` insertar, `POST /:id` actualizar y `DELETE /:id` eliminar. Pedidos, comprobantes, detalle de pedidos y órdenes de compra no tienen `DELETE`.
