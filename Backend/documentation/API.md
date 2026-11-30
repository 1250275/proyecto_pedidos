# Documentación de la API — bd_tienda

Backend en NodeJS (Express + MySQL) del proyecto **proyecto_pedidos**.

| | |
|---|---|
| **URL base** | `http://localhost:3000/api` |
| **Formato** | JSON (`Content-Type: application/json`) |
| **Autenticación** | JWT en la cookie `httpOnly` **`token`** (se obtiene con [`POST /api/auth/login`](#post-apiauthlogin)). Todas las rutas la requieren excepto login y logout. |
| **Frontend (Angular)** | Enviar todas las peticiones con `withCredentials: true` para que el navegador mande la cookie. CORS solo acepta el origen de `CORS_ORIGIN` (por defecto `http://localhost:4200`). |
| **Fechas** | `date` → `YYYY-MM-DD`, `datetime` → `YYYY-MM-DD HH:MM:SS` |
| **Decimales** | Se envían como número (`105.00`) y MySQL los devuelve como texto (`"105.00"`). |

## Índice

- [Convenciones generales](#convenciones-generales)
- [Integridad al eliminar](#integridad-al-eliminar)
- [Matriz de acceso por rol](#matriz-de-acceso-por-rol)
- [Autenticación](#autenticación) — `/api/auth`
- [Cajas](#cajas) — `/api/drawers`
- [Empleados](#empleados) — `/api/employees`
- [Clientes](#clientes) — `/api/customers`
- [Productos](#productos) — `/api/products`
- [Proveedores](#proveedores) — `/api/suppliers`
- [Pedidos](#pedidos) — `/api/orders` (incluye `checkout` para registrar ventas desde el carrito)
- [Comprobantes](#comprobantes) — `/api/receipts`
- [Reclamos](#reclamos) — `/api/complaints`
- [Detalle de pedidos](#detalle-de-pedidos) — `/api/order-details`
- [Detalle de proveedores](#detalle-de-proveedores) — `/api/product-suppliers`
- [Órdenes de compra](#órdenes-de-compra) — `/api/purchase-orders` (ingreso de productos al inventario)
- [Usuarios](#usuarios) — `/api/users`
- [Roles](#roles) — `/api/roles`

## Convenciones generales

Cada recurso expone estas operaciones (salvo las excepciones de la [matriz de acceso](#matriz-de-acceso-por-rol): pedidos, comprobantes, su detalle y las órdenes de compra no se eliminan):

| Método | Ruta | Operación |
|---|---|---|
| `GET` | `/api/{recurso}` | Listar todos |
| `GET` | `/api/{recurso}/{id}` | Obtener uno |
| `POST` | `/api/{recurso}` | Insertar |
| `POST` | `/api/{recurso}/{id}` | Actualizar (se usa `POST`, no `PUT`) |
| `DELETE` | `/api/{recurso}/{id}` | Eliminar |

En las tablas con llave compuesta, `{id}` se reemplaza por las dos llaves: `/{llave1}/{llave2}`.

**Actualización parcial:** al actualizar solo se modifican los campos enviados en el cuerpo; los demás quedan igual.

### Respuestas comunes

| Código | Cuándo | Cuerpo |
|---|---|---|
| `200` | Operación correcta | Ver cada endpoint |
| `400` | Datos inválidos o una regla de negocio no se cumple (stock, caja, estado del registro) | `{ "message": "..." }` |
| `401` | No hay sesión, el token es inválido o expiró, o el usuario ya no está activo | `{ "message": "No autenticado" }` |
| `403` | El rol del usuario no tiene permiso para esa operación | `{ "message": "No tiene permisos para realizar esta acción" }` |
| `404` | No existe un registro con esa llave (obtener, actualizar, eliminar), o la ruta no existe | `{ "message": "Registro no encontrado" }` |
| `409` | No se puede eliminar porque otro registro lo usa (ver [Integridad al eliminar](#integridad-al-eliminar)) | `{ "message": "No se puede eliminar este cliente porque tiene 1 pedido y 1 reclamo." }` |
| `500` | Error de conexión o de MySQL (campo requerido faltante, llave duplicada, llave foránea inexistente, restricción `CHECK`, registro referenciado por otra tabla) | Objeto de error de MySQL |

Ejemplo de error `500` (llave duplicada):

```json
{
  "code": "ER_DUP_ENTRY",
  "errno": 1062,
  "sqlState": "23000",
  "sqlMessage": "Duplicate entry 'ana.lopez@tienda.hn' for key 'empleado.uq_empleado_email'",
  "sql": "insert into empleado set ..."
}
```

Códigos de MySQL más comunes:

| `code` | Significado |
|---|---|
| `ER_DUP_ENTRY` | Llave primaria o campo único repetido |
| `ER_NO_REFERENCED_ROW_2` | La llave foránea enviada no existe |
| `ER_ROW_IS_REFERENCED_2` | No se puede eliminar: otra tabla lo referencia (respaldo de la base; normalmente el servidor responde antes con `409`) |
| `ER_CHECK_CONSTRAINT_VIOLATED` | No cumple una restricción `CHECK` (montos negativos, email inválido, fechas, etc.) |
| `ER_NO_DEFAULT_FOR_FIELD` | Falta un campo requerido |
| `ER_BAD_FIELD_ERROR` | Se envió un campo que no existe en la tabla |

---

## Integridad al eliminar

Ningún registro que otro registro use se puede eliminar. El servidor revisa las relaciones antes de borrar y responde `409` con el detalle de lo que está relacionado; además, todas las llaves foráneas de la base son `ON DELETE RESTRICT` (no hay borrados en cascada).

| Se quiere eliminar | No se puede si tiene |
|---|---|
| Cliente | pedidos o reclamos |
| Empleado | usuario, caja asignada, pedidos, reclamos, comprobantes anulados u órdenes de compra registradas o recibidas |
| Caja | pedidos |
| Producto | pedidos, órdenes de compra o proveedores asociados |
| Proveedor | órdenes de compra o productos asociados |

Los pedidos, su detalle, los comprobantes y las órdenes de compra **no se eliminan**: los comprobantes y las órdenes se **anulan** y quedan como historial.

---

## Matriz de acceso por rol

Todas las rutas (excepto `login` y `logout`) requieren sesión. **Consultar** (`GET`) está permitido para todos los roles, salvo usuarios y órdenes de compra. **Eliminar** es solo para el Administrador.

| Recurso | Insertar / actualizar | Eliminar |
|---|---|---|
| `/api/drawers` | Administrador | Administrador |
| `/api/employees` | Administrador | Administrador |
| `/api/customers` | Administrador, Cajero | Administrador |
| `/api/products` | Administrador | Administrador |
| `/api/suppliers` | Administrador | Administrador |
| `/api/orders` | Administrador, Cajero (solo `checkout`; no se actualizan) | — (no se eliminan) |
| `/api/receipts` | Administrador (solo anular; se crean con `checkout`) | — (no se eliminan) |
| `/api/complaints` | Administrador, Cajero | Administrador |
| `/api/order-details` | — (solo consulta; se crea con `checkout`) | — |
| `/api/product-suppliers` | Administrador | Administrador |
| `/api/purchase-orders` | Registrar y modificar: solo Comprador. Anular: Administrador, Comprador (anular una orden ya recibida: solo Administrador). Aprobar: Administrador. Recibir: solo Bodeguero. Consultar: Administrador, Comprador y Bodeguero | — (no se eliminan) |
| `/api/users` | Administrador (también para consultar) | Administrador |
| `/api/roles` | — (solo consulta, Administrador) | — |

Los roles son fijos: `Administrador`, `Cajero`, `Bodeguero` y `Comprador` (columna `usuarios.rol`).

---

## Autenticación

El inicio de sesión devuelve un **JWT** dentro de la cookie `httpOnly` `token` (no es accesible desde JavaScript). El token contiene `id_usuario` y `rol` y dura `JWT_EXPIRES_HOURS` horas (8 por defecto).

En cada petición protegida el backend verifica el token **y** consulta el usuario en la base de datos: si fue eliminado, inactivado o bloqueado, responde `401` aunque el token no haya expirado, y si su rol cambió se usa el rol actual.

**Atributos de la cookie:** `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` solo cuando `NODE_ENV=production`.

**Bloqueo temporal:** después de **5** contraseñas incorrectas seguidas el usuario no puede iniciar sesión durante **15 minutos** (`usuarios.bloqueado_hasta`). Al vencer el plazo se desbloquea solo y los intentos vuelven a empezar. El Administrador puede desbloquearlo antes con [`POST /api/users/{id}/unlock`](#post-apiusersidunlock). El bloqueo temporal no cierra las sesiones que ya estaban abiertas. `estado = bloqueado` queda solo para un bloqueo manual del Administrador.

**Usuarios de prueba** (`Ingresar_Datos.sql`):

| nombre_usuario | contrasena | rol |
|---|---|---|
| `cmejia` | `Admin2026*` | Administrador |
| `alopez` | `Cajero01*` | Cajero |
| `jmartinez` | `Cajero02*` | Cajero |
| `mhernandez` | `Cajero03*` | Cajero |
| `lramirez` | `Bodega01*` | Bodeguero |
| `psuazo` | `Compras01*` | Comprador |

### `POST` /api/auth/login

Inicia sesión y guarda el JWT en la cookie `token`. Reinicia los intentos fallidos y actualiza `ultimo_acceso`.

**Acceso:** Público

**Campos del cuerpo**

| Campo | Tipo | Requerido | Notas |
|---|---|:---:|---|
| `nombre_usuario` | string | Sí |  |
| `contrasena` | string | Sí |  |

**Cuerpo de la petición**

```json
{
  "nombre_usuario": "cmejia",
  "contrasena": "Admin2026*"
}
```

**Respuesta `200`** — además envía el encabezado `Set-Cookie: token=...; HttpOnly; SameSite=Lax`

```json
{
  "message": "Inicio de sesión correcto",
  "usuario": {
    "id_usuario": 1,
    "nombre_usuario": "cmejia",
    "rol": "Administrador"
  }
}
```

**Respuesta `400`**

```json
{
  "message": "Debe enviar nombre_usuario y contrasena"
}
```

**Respuesta `401`** — el usuario no existe o la contraseña es incorrecta (no se indica cuál)

```json
{
  "message": "Usuario o contraseña incorrectos"
}
```

Cuando a un usuario existente le quedan 2 intentos o menos, el mensaje lo avisa e incluye `intentos_restantes`:

```json
{
  "message": "Usuario o contraseña incorrectos. Le queda 1 intento antes del bloqueo temporal de 15 minutos.",
  "intentos_restantes": 1
}
```

**Respuesta `403`** — bloqueo temporal por intentos fallidos (incluye los minutos que faltan)

```json
{
  "message": "Demasiados intentos fallidos. Intente de nuevo en 15 minutos o pida al administrador que lo desbloquee.",
  "minutos_restantes": 15
}
```

También responde `403` con `Usuario inactivo. Contacte al administrador.` o `Usuario bloqueado. Contacte al administrador.` (bloqueo manual).

> **Nota:** `-c cookies.txt` guarda la cookie para usarla en los demás ejemplos con `-b cookies.txt`.

```bash
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"nombre_usuario":"cmejia","contrasena":"Admin2026*"}'
```

### `POST` /api/auth/logout

Cierra la sesión eliminando la cookie `token`.

**Acceso:** Público (funciona aunque el token ya haya expirado)

**Respuesta `200`**

```json
{
  "message": "Sesión cerrada"
}
```

```bash
curl -b cookies.txt -c cookies.txt -X POST http://localhost:3000/api/auth/logout
```

### `GET` /api/auth/me

Devuelve el usuario que inició sesión. El frontend lo usa al recargar la página para saber si hay sesión y cuál es el rol (no puede leer la cookie `httpOnly`).

**Acceso:** Cualquier usuario autenticado

**Respuesta `200`**

```json
{
  "id_usuario": 1,
  "nombre_usuario": "cmejia",
  "rol": "Administrador",
  "estado": "activo",
  "ultimo_acceso": "2026-11-18 18:52:17",
  "id_empleado": 1,
  "nombre": "Carlos",
  "apellidos": "Mejía Rivera",
  "id_caja": null
}
```

`id_caja` es la caja asignada al empleado del usuario (`null` si no tiene).

**Respuesta `401`** — sin cookie; también `Sesión inválida o expirada` o `Usuario no autorizado`

```json
{
  "message": "No autenticado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/auth/me
```

### `POST` /api/auth/change-password

Cambia la contraseña del usuario que inició sesión.

**Acceso:** Cualquier usuario autenticado

**Campos del cuerpo**

| Campo | Tipo | Requerido | Notas |
|---|---|:---:|---|
| `contrasena_actual` | string | Sí |  |
| `contrasena_nueva` | string | Sí | Mínimo 8 caracteres. |

**Cuerpo de la petición**

```json
{
  "contrasena_actual": "Admin2026*",
  "contrasena_nueva": "NuevaClave1*"
}
```

**Respuesta `200`**

```json
{
  "message": "Contraseña actualizada"
}
```

**Respuesta `400`** — también si falta un campo o la nueva tiene menos de 8 caracteres

```json
{
  "message": "La contraseña actual es incorrecta"
}
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/auth/change-password \
  -H "Content-Type: application/json" \
  -d '{"contrasena_actual":"Admin2026*","contrasena_nueva":"NuevaClave1*"}'
```

[↑ Volver al índice](#índice)

---

## Cajas

Cajas registradoras de la tienda. Cada caja se asigna a un empleado (uno por caja y una caja por empleado): el Cajero solo puede vender en la suya.

**Tabla:** `caja` · **Ruta base:** `/api/drawers`

### Esquema

| Campo | Tipo | Requerido al insertar | Notas |
|---|---|:---:|---|
| `id_caja` | integer | No | Autoincremental. No se envía al insertar. |
| `monto_dinero` | decimal(12,2) | No | Por defecto 0.00. Debe ser >= 0. |
| `id_empleado` | integer | No | FK → `empleado.id_empleado`. Único: un empleado solo puede tener una caja. `null` = sin asignar. Un empleado con caja asignada no se puede eliminar. |
| `nombre_empleado` | string | — | Solo lectura: nombre y apellidos del empleado asignado. |

### `GET` /api/drawers

Lista todos los registros de `caja`.

**Acceso:** todos los roles

**Respuesta `200`**

```json
[
  {
    "id_caja": 1,
    "monto_dinero": "2648.00",
    "id_empleado": 2,
    "nombre_empleado": "Ana López Zelaya"
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/drawers
```

### `GET` /api/drawers/{id}

Obtiene un registro por su llave.

**Acceso:** todos los roles

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id de la caja (`id_caja`) |

**Respuesta `200`**

```json
{
  "id_caja": 1,
  "monto_dinero": "2648.00"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/drawers/1
```

### `POST` /api/drawers

Inserta un registro nuevo.

**Acceso:** Administrador

**Cuerpo de la petición**

```json
{
  "monto_dinero": 1000.0
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Guardado",
  "id": 11
}
```

`id` es el valor autoincremental generado. El producto queda con `stock` 0 y `precio_compra` `null` hasta que se reciba su primera orden de compra.

**Respuesta `400`**

```json
{
  "message": "El precio de venta debe ser un número mayor que 0"
}
```

**Respuesta `500`:** falta un campo requerido, llave duplicada, llave foránea inexistente o no se cumple una restricción.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/drawers \
  -H "Content-Type: application/json" \
  -d '{"monto_dinero": 1000.0}'
```

### `POST` /api/drawers/{id}

Actualiza un registro. Solo se modifican los campos enviados.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id de la caja (`id_caja`) |

**Cuerpo de la petición**

```json
{
  "monto_dinero": 1500.0
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Actualizado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/drawers/1 \
  -H "Content-Type: application/json" \
  -d '{"monto_dinero": 1500.0}'
```

### `DELETE` /api/drawers/{id}

Elimina un registro.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id de la caja (`id_caja`) |

**Respuesta `200`**

```json
{
  "message": "Registro Eliminado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

**Respuesta `409`** — la caja tiene pedidos

```json
{
  "message": "No se puede eliminar esta caja porque tiene 4 pedidos."
}
```

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/drawers/1
```

[↑ Volver al índice](#índice)

---

## Empleados

Empleados de la tienda. El acceso al sistema (usuario y contraseña) se maneja en [Usuarios](#usuarios).

**Tabla:** `empleado` · **Ruta base:** `/api/employees`

### Esquema

| Campo | Tipo | Requerido al insertar | Notas |
|---|---|:---:|---|
| `id_empleado` | integer | No | Autoincremental. No se envía al insertar. |
| `nombre` | string(50) | Sí |  |
| `apellidos` | string(80) | Sí |  |
| `dni` | string(15) | Sí | Único. |
| `email` | string(100) | Sí | Único. Formato válido (`x@y.z`). |
| `cargo` | string(50) | Sí | Ej.: Administrador, Cajero, Bodeguero, Comprador. |
| `fecha_ingreso` | date (YYYY-MM-DD) | Sí | Debe ser posterior a `fecha_nacimiento`. |
| `fecha_nacimiento` | date (YYYY-MM-DD) | Sí |  |

### `GET` /api/employees

Lista todos los registros de `empleado`.

**Acceso:** todos los roles

**Respuesta `200`**

```json
[
  {
    "id_empleado": 2,
    "nombre": "Ana",
    "apellidos": "López Zelaya",
    "dni": "0801199222222",
    "email": "ana.lopez@tienda.hn",
    "cargo": "Cajero",
    "fecha_ingreso": "2021-06-15",
    "fecha_nacimiento": "1992-09-22"
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/employees
```

### `GET` /api/employees/{id}

Obtiene un registro por su llave.

**Acceso:** todos los roles

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del empleado (`id_empleado`) |

**Respuesta `200`**

```json
{
  "id_empleado": 2,
  "nombre": "Ana",
  "apellidos": "López Zelaya",
  "dni": "0801199222222",
  "email": "ana.lopez@tienda.hn",
  "cargo": "Cajero",
  "fecha_ingreso": "2021-06-15",
  "fecha_nacimiento": "1992-09-22"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/employees/2
```

### `POST` /api/employees

Inserta un registro nuevo.

**Acceso:** Administrador

**Cuerpo de la petición**

```json
{
  "nombre": "Laura",
  "apellidos": "Paz Midence",
  "dni": "0801199966666",
  "email": "laura.paz@tienda.hn",
  "cargo": "Cajero",
  "fecha_ingreso": "2026-11-18",
  "fecha_nacimiento": "1999-04-10"
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Guardado",
  "id": 11
}
```

`id` es el valor autoincremental generado.

**Respuesta `500`:** falta un campo requerido, llave duplicada, llave foránea inexistente o no se cumple una restricción.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/employees \
  -H "Content-Type: application/json" \
  -d '{"nombre": "Laura", "apellidos": "Paz Midence", "dni": "0801199966666", "email": "laura.paz@tienda.hn", "cargo": "Cajero", "fecha_ingreso": "2026-11-18", "fecha_nacimiento": "1999-04-10"}'
```

### `POST` /api/employees/{id}

Actualiza un registro. Solo se modifican los campos enviados.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del empleado (`id_empleado`) |

**Cuerpo de la petición**

```json
{
  "cargo": "Administrador"
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Actualizado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/employees/2 \
  -H "Content-Type: application/json" \
  -d '{"cargo": "Administrador"}'
```

### `DELETE` /api/employees/{id}

Elimina un registro.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del empleado (`id_empleado`) |

**Respuesta `200`**

```json
{
  "message": "Registro Eliminado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

**Respuesta `409`** — el empleado tiene usuario, caja asignada, pedidos, reclamos, comprobantes anulados u órdenes de compra

```json
{
  "message": "No se puede eliminar este empleado porque tiene 1 usuario, 1 caja asignada y 4 pedidos."
}
```

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/employees/2
```

[↑ Volver al índice](#índice)

---

## Clientes

Clientes de la tienda. La llave es el DNI (no es autoincremental).

**Tabla:** `cliente` · **Ruta base:** `/api/customers`

### Esquema

| Campo | Tipo | Requerido al insertar | Notas |
|---|---|:---:|---|
| `dni_cliente` | string(15) | Sí | Llave primaria. Se envía al insertar. |
| `nombre` | string(50) | Sí |  |
| `apellido` | string(80) | Sí |  |
| `telefono` | string(20) | No |  |
| `email` | string(100) | No | Único. Formato válido si se envía. |
| `direccion` | string(200) | No |  |
| `fecha_nacimiento` | date (YYYY-MM-DD) | No |  |

### `GET` /api/customers

Lista todos los registros de `cliente`.

**Acceso:** todos los roles

**Respuesta `200`**

```json
[
  {
    "dni_cliente": "0801199012345",
    "nombre": "Karla",
    "apellido": "Rodríguez",
    "telefono": "9876-5432",
    "email": "karla.rodriguez@gmail.com",
    "direccion": "Col. Kennedy, Tegucigalpa",
    "fecha_nacimiento": "1990-04-12"
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/customers
```

### `GET` /api/customers/{id}

Obtiene un registro por su llave.

**Acceso:** todos los roles

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | string | DNI del cliente (`dni_cliente`) |

**Respuesta `200`**

```json
{
  "dni_cliente": "0801199012345",
  "nombre": "Karla",
  "apellido": "Rodríguez",
  "telefono": "9876-5432",
  "email": "karla.rodriguez@gmail.com",
  "direccion": "Col. Kennedy, Tegucigalpa",
  "fecha_nacimiento": "1990-04-12"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/customers/0801199012345
```

### `POST` /api/customers

Inserta un registro nuevo.

**Acceso:** Administrador, Cajero

**Cuerpo de la petición**

```json
{
  "dni_cliente": "0801199588990",
  "nombre": "Mario",
  "apellido": "Funes",
  "telefono": "9911-2233",
  "email": "mario.funes@gmail.com",
  "direccion": "Col. Lara, Tegucigalpa",
  "fecha_nacimiento": "1995-07-01"
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Guardado",
  "id": "0801199588990"
}
```

`id` es la misma llave enviada en el cuerpo.

**Respuesta `500`:** falta un campo requerido, llave duplicada, llave foránea inexistente o no se cumple una restricción.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/customers \
  -H "Content-Type: application/json" \
  -d '{"dni_cliente": "0801199588990", "nombre": "Mario", "apellido": "Funes", "telefono": "9911-2233", "email": "mario.funes@gmail.com", "direccion": "Col. Lara, Tegucigalpa", "fecha_nacimiento": "1995-07-01"}'
```

### `POST` /api/customers/{id}

Actualiza un registro. Solo se modifican los campos enviados.

**Acceso:** Administrador, Cajero

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | string | DNI del cliente (`dni_cliente`) |

**Cuerpo de la petición**

```json
{
  "telefono": "9911-0000"
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Actualizado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/customers/0801199012345 \
  -H "Content-Type: application/json" \
  -d '{"telefono": "9911-0000"}'
```

### `DELETE` /api/customers/{id}

Elimina un registro.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | string | DNI del cliente (`dni_cliente`) |

**Respuesta `200`**

```json
{
  "message": "Registro Eliminado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

**Respuesta `409`** — el cliente tiene pedidos o reclamos

```json
{
  "message": "No se puede eliminar este cliente porque tiene 1 pedido y 1 reclamo."
}
```

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/customers/0801199012345
```

[↑ Volver al índice](#índice)

---

## Productos

Inventario de productos.

**Tabla:** `producto` · **Ruta base:** `/api/products`

### Esquema

| Campo | Tipo | Requerido al insertar | Notas |
|---|---|:---:|---|
| `id_producto` | integer | No | Autoincremental. No se envía al insertar. |
| `nombre` | string(100) | Sí |  |
| `marca` | string(50) | No |  |
| `categoria` | string(50) | Sí |  |
| `precio_compra` | decimal(10,2) | — | Solo lectura. Es el costo de la última [orden de compra recibida](#post-apipurchase-ordersidreceive); un producto nuevo inicia en `null`. Si se envía al insertar o actualizar, se ignora. |
| `precio_venta` | decimal(10,2) | No | Mayor que 0 y no menor que `precio_compra` (si ya tiene). Si se deja vacío, se fija al [aprobar](#post-apipurchase-ordersidapprove) la primera orden de compra; mientras no tenga, el producto no se puede vender. |
| `stock` | integer | — | Solo lectura. Un producto nuevo inicia en 0; sube al [recibir una orden de compra](#post-apipurchase-ordersidreceive) y baja con cada venta. Si se envía al insertar o actualizar, se ignora. |
| `stock_limite` | integer | No | Stock mínimo de alerta. Por defecto 0. |
| `descripcion` | text | No |  |

### `GET` /api/products

Lista todos los registros de `producto`.

**Acceso:** todos los roles

**Respuesta `200`**

```json
[
  {
    "id_producto": 1,
    "nombre": "Arroz Blanco 5 lb",
    "marca": "El Granero",
    "categoria": "Granos básicos",
    "precio_compra": "85.00",
    "precio_venta": "105.00",
    "stock": 120,
    "stock_limite": 20,
    "descripcion": "Arroz blanco grano largo"
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/products
```

### `GET` /api/products/{id}

Obtiene un registro por su llave.

**Acceso:** todos los roles

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del producto (`id_producto`) |

**Respuesta `200`**

```json
{
  "id_producto": 1,
  "nombre": "Arroz Blanco 5 lb",
  "marca": "El Granero",
  "categoria": "Granos básicos",
  "precio_compra": "85.00",
  "precio_venta": "105.00",
  "stock": 120,
  "stock_limite": 20,
  "descripcion": "Arroz blanco grano largo"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/products/1
```

### `POST` /api/products

Inserta un registro nuevo.

**Acceso:** Administrador

**Cuerpo de la petición**

```json
{
  "nombre": "Harina de Maíz 2 lb",
  "marca": "Maseca",
  "categoria": "Abarrotes",
  "precio_venta": 40.0,
  "stock_limite": 10,
  "descripcion": "Harina de maíz nixtamalizado"
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Guardado",
  "id": 11
}
```

`id` es el valor autoincremental generado.

**Respuesta `500`:** falta un campo requerido, llave duplicada, llave foránea inexistente o no se cumple una restricción.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/products \
  -H "Content-Type: application/json" \
  -d '{"nombre": "Harina de Maíz 2 lb", "marca": "Maseca", "categoria": "Abarrotes", "precio_venta": 40.0, "stock_limite": 10, "descripcion": "Harina de maíz nixtamalizado"}'
```

### `POST` /api/products/{id}

Actualiza un registro. Solo se modifican los campos enviados.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del producto (`id_producto`) |

**Cuerpo de la petición**

```json
{
  "precio_venta": 110.0,
  "stock_limite": 15
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Actualizado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

**Respuesta `400`:** el precio de venta no es mayor que 0 o queda por debajo del precio de compra.

```json
{
  "message": "El precio de venta no puede ser menor que el precio de compra (L 85.00)"
}
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/products/1 \
  -H "Content-Type: application/json" \
  -d '{"precio_venta": 110.0, "stock_limite": 15}'
```

### `DELETE` /api/products/{id}

Elimina un registro.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del producto (`id_producto`) |

**Respuesta `200`**

```json
{
  "message": "Registro Eliminado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

**Respuesta `409`** — el producto tiene pedidos, órdenes de compra o proveedores asociados

```json
{
  "message": "No se puede eliminar este producto porque tiene 3 pedidos, 1 orden de compra y 2 proveedores asociados."
}
```

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/products/1
```

[↑ Volver al índice](#índice)

---

## Proveedores

Proveedores de productos.

**Tabla:** `proveedor` · **Ruta base:** `/api/suppliers`

### Esquema

| Campo | Tipo | Requerido al insertar | Notas |
|---|---|:---:|---|
| `id_proveedor` | integer | No | Autoincremental. No se envía al insertar. |
| `nombre` | string(100) | Sí |  |
| `telefono` | string(20) | No |  |
| `n_cuenta` | string(30) | No | Número de cuenta bancaria. |
| `email` | string(100) | No | Único. Formato válido si se envía. |

### `GET` /api/suppliers

Lista todos los registros de `proveedor`.

**Acceso:** todos los roles

**Respuesta `200`**

```json
[
  {
    "id_proveedor": 1,
    "nombre": "Distribuidora Central S.A.",
    "telefono": "2234-5678",
    "n_cuenta": "200-01-123456-7",
    "email": "ventas@distcentral.hn"
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/suppliers
```

### `GET` /api/suppliers/{id}

Obtiene un registro por su llave.

**Acceso:** todos los roles

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del proveedor (`id_proveedor`) |

**Respuesta `200`**

```json
{
  "id_proveedor": 1,
  "nombre": "Distribuidora Central S.A.",
  "telefono": "2234-5678",
  "n_cuenta": "200-01-123456-7",
  "email": "ventas@distcentral.hn"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/suppliers/1
```

### `POST` /api/suppliers

Inserta un registro nuevo.

**Acceso:** Administrador

**Cuerpo de la petición**

```json
{
  "nombre": "Abarrotería El Sol",
  "telefono": "2233-4455",
  "n_cuenta": "100-03-111222-9",
  "email": "ventas@elsol.hn"
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Guardado",
  "id": 11
}
```

`id` es el valor autoincremental generado.

**Respuesta `500`:** falta un campo requerido, llave duplicada, llave foránea inexistente o no se cumple una restricción.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/suppliers \
  -H "Content-Type: application/json" \
  -d '{"nombre": "Abarrotería El Sol", "telefono": "2233-4455", "n_cuenta": "100-03-111222-9", "email": "ventas@elsol.hn"}'
```

### `POST` /api/suppliers/{id}

Actualiza un registro. Solo se modifican los campos enviados.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del proveedor (`id_proveedor`) |

**Cuerpo de la petición**

```json
{
  "telefono": "2233-0000"
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Actualizado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/suppliers/1 \
  -H "Content-Type: application/json" \
  -d '{"telefono": "2233-0000"}'
```

### `DELETE` /api/suppliers/{id}

Elimina un registro.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del proveedor (`id_proveedor`) |

**Respuesta `200`**

```json
{
  "message": "Registro Eliminado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

**Respuesta `409`** — el proveedor tiene órdenes de compra o productos asociados

```json
{
  "message": "No se puede eliminar este proveedor porque tiene 1 orden de compra y 4 productos asociados."
}
```

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/suppliers/1
```

[↑ Volver al índice](#índice)

---

## Pedidos

Encabezado de los pedidos (ventas). El detalle de productos está en `order-details`.

Los pedidos solo se crean desde una venta con [`POST /api/orders/checkout`](#post-apiorderscheckout), que registra el pedido, su detalle y su comprobante en una sola transacción. Un pedido **no se actualiza ni se elimina**: si se cancela después de facturarse, se [anula su comprobante](#post-apireceiptsidvoid), lo que devuelve los productos al inventario y resta el total de la caja.

**Tabla:** `pedido` · **Ruta base:** `/api/orders`

Al consultar, cada pedido incluye `codigo_comprobante` y `estado` (`emitido` o `anulado`) de su comprobante.

### Esquema

| Campo | Tipo | Requerido al insertar | Notas |
|---|---|:---:|---|
| `id_pedido` | integer | No | Autoincremental. No se envía al insertar. |
| `total` | decimal(12,2) | No | Lo calcula el servidor como la suma de los `sub_total` del detalle. Si se envía al insertar o actualizar, se ignora. |
| `fecha_hora` | datetime (YYYY-MM-DD HH:MM:SS) | No | Por defecto la fecha y hora actual. |
| `dni_cliente` | string(15) | Sí | FK → `cliente.dni_cliente`. |
| `id_empleado` | integer | Sí | FK → `empleado.id_empleado`. |
| `id_caja` | integer | Sí | FK → `caja.id_caja`. |
| `codigo_comprobante` | string | — | Solo lectura: comprobante del pedido. |
| `estado` | string | — | Solo lectura: `emitido` o `anulado` (estado del comprobante). |

### `GET` /api/orders

Lista todos los registros de `pedido`.

**Acceso:** todos los roles

**Respuesta `200`**

```json
[
  {
    "id_pedido": 1,
    "total": "498.00",
    "fecha_hora": "2026-11-02 08:15:00",
    "dni_cliente": "0801199012345",
    "id_empleado": 2,
    "id_caja": 1,
    "codigo_comprobante": "000-001-01-00000001",
    "estado": "emitido"
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/orders
```

### `GET` /api/orders/{id}

Obtiene un registro por su llave.

**Acceso:** todos los roles

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del pedido (`id_pedido`) |

**Respuesta `200`**

```json
{
  "id_pedido": 1,
  "total": "498.00",
  "fecha_hora": "2026-11-02 08:15:00",
  "dni_cliente": "0801199012345",
  "id_empleado": 2,
  "id_caja": 1,
  "codigo_comprobante": "000-001-01-00000001",
  "estado": "emitido"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/orders/1
```

### `POST` /api/orders/checkout

Registra una venta completa desde el carrito de compras. En una sola transacción:

1. define la caja: el Administrador elige cualquiera con `id_caja`; el Cajero vende siempre en la caja asignada a su empleado (puede omitir `id_caja`);
1. valida que el cliente, la caja y los productos existan y que haya stock suficiente;
2. crea el pedido con el empleado del usuario que inició sesión;
3. crea el detalle con el precio de venta actual de cada producto y descuenta el stock;
4. genera el comprobante con el siguiente número (`000-001-01-` + 8 dígitos);
5. suma el total al `monto_dinero` de la caja.

Si cualquier paso falla no se guarda nada. Si un producto aparece varias veces en `productos`, se suman sus cantidades.

**Acceso:** Administrador, Cajero

**Cuerpo de la petición**

```json
{
  "dni_cliente": "0801199012345",
  "id_caja": 1,
  "productos": [
    { "id_producto": 1, "cantidad": 3 },
    { "id_producto": 2, "cantidad": 1 }
  ]
}
```

**Respuesta `200`**

```json
{
  "message": "Venta registrada",
  "id_pedido": 11,
  "codigo_comprobante": "000-001-01-00000011",
  "fecha_hora": "2026-11-22 17:42:28",
  "dni_cliente": "0801199012345",
  "id_empleado": 2,
  "id_caja": 1,
  "total": "363.00",
  "productos": [
    { "id_producto": 1, "nombre": "Arroz Blanco 5 lb", "cantidad": 3, "precio_unitario": "105.00", "sub_total": "315.00" },
    { "id_producto": 2, "nombre": "Frijoles Rojos 2 lb", "cantidad": 1, "precio_unitario": "48.00", "sub_total": "48.00" }
  ]
}
```

**Respuesta `400`**

```json
{
  "message": "Stock insuficiente: solo hay 80 unidades de Aceite Vegetal 1 L"
}
```

**Respuesta `403`** — el Cajero envía otra caja, o no tiene caja asignada (`No tiene una caja asignada. Pida al administrador que le asigne una.`)

```json
{
  "message": "Solo puede vender en su caja asignada (Caja 1)"
}
```

También responde `400` si el carrito está vacío, si falta `dni_cliente` (o `id_caja` cuando vende el Administrador), si una cantidad no es un entero mayor que 0, o si el cliente o la caja no existen.

**Respuesta `404`:** un producto no existe.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/orders/checkout \
  -H "Content-Type: application/json" \
  -d '{"dni_cliente": "0801199012345", "id_caja": 1, "productos": [{"id_producto": 1, "cantidad": 3}]}'
```

[↑ Volver al índice](#índice)

---

## Comprobantes

Comprobante (factura) de un pedido. Relación 1 a 1 con `pedido`. La llave es el código (no es autoincremental).

Los comprobantes se generan automáticamente al registrar una venta con [`POST /api/orders/checkout`](#post-apiorderscheckout). **No se editan ni se eliminan**: si el pedido se cancela después de facturarse, el Administrador [anula el comprobante](#post-apireceiptsidvoid). El comprobante anulado y su pedido se conservan como historial.

**Tabla:** `comprobante` · **Ruta base:** `/api/receipts`

### Esquema

| Campo | Tipo | Notas |
|---|---|---|
| `codigo_comprobante` | string(25) | Llave primaria. Formato SAR: `establecimiento-punto-tipo-correlativo`. |
| `id_pedido` | integer | FK → `pedido.id_pedido`. Único (un comprobante por pedido). |
| `estado` | string | `emitido` (por defecto) o `anulado`. |
| `fecha_anulacion` | datetime | Cuándo se anuló. `null` si está emitido. |
| `motivo_anulacion` | string(200) | Motivo de la anulación. `null` si está emitido. |
| `id_empleado_anula` | integer | FK → `empleado.id_empleado`. Empleado del usuario que lo anuló. |
| `nombre_empleado_anula` | string | Solo lectura: nombre del empleado que lo anuló. |

Una restricción `CHECK` obliga a que un comprobante anulado tenga fecha y motivo, y uno emitido no los tenga.

### `GET` /api/receipts

Lista todos los registros de `comprobante`.

**Acceso:** todos los roles

**Respuesta `200`**

```json
[
  {
    "codigo_comprobante": "000-001-01-00000001",
    "id_pedido": 1,
    "estado": "emitido",
    "fecha_anulacion": null,
    "motivo_anulacion": null,
    "id_empleado_anula": null,
    "nombre_empleado_anula": null
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/receipts
```

### `GET` /api/receipts/{id}

Obtiene un registro por su llave.

**Acceso:** todos los roles

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | string | Código del comprobante (`codigo_comprobante`) |

**Respuesta `200`**

```json
{
  "codigo_comprobante": "000-001-01-00000011",
  "id_pedido": 11,
  "estado": "anulado",
  "fecha_anulacion": "2026-11-28 19:46:25",
  "motivo_anulacion": "Cliente canceló el pedido",
  "id_empleado_anula": 1,
  "nombre_empleado_anula": "Carlos Mejía Rivera"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/receipts/000-001-01-00000001
```

### `POST` /api/receipts/{id}/void

Anula (reversa) el comprobante. En una sola transacción:

1. devuelve al `stock` las cantidades de cada producto del pedido;
2. resta el total del pedido del `monto_dinero` de su caja;
3. marca el comprobante como `anulado` con la fecha, el motivo y el empleado que lo anuló.

Si cualquier paso falla no se guarda nada.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | string | Código del comprobante (`codigo_comprobante`) |

**Cuerpo de la petición**

| Campo | Tipo | Requerido | Notas |
|---|---|:---:|---|
| `motivo` | string | Sí | Entre 5 y 200 caracteres. |

```json
{
  "motivo": "Cliente canceló el pedido"
}
```

**Respuesta `200`**

```json
{
  "message": "Comprobante anulado",
  "codigo_comprobante": "000-001-01-00000011",
  "id_pedido": 11,
  "unidades_devueltas": 3,
  "monto_devuelto": "264.00",
  "id_caja": 2
}
```

**Respuesta `400`** — falta el motivo, el comprobante ya está anulado, o la caja no tiene dinero suficiente para devolver el total

```json
{
  "message": "El comprobante ya está anulado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/receipts/000-001-01-00000011/void \
  -H "Content-Type: application/json" \
  -d '{"motivo": "Cliente canceló el pedido"}'
```

[↑ Volver al índice](#índice)

---

## Reclamos

Reclamos de clientes, atendidos por un empleado.

**Tabla:** `reclamo` · **Ruta base:** `/api/complaints`

### Esquema

| Campo | Tipo | Requerido al insertar | Notas |
|---|---|:---:|---|
| `id_reclamo` | integer | No | Autoincremental. No se envía al insertar. |
| `observaciones` | string(500) | Sí |  |
| `tipo_reclamo` | string(50) | Sí | Ej.: Error de cobro, Devolución. |
| `dni_cliente` | string(15) | Sí | FK → `cliente.dni_cliente`. |
| `id_empleado` | integer | Sí | FK → `empleado.id_empleado`. |

### `GET` /api/complaints

Lista todos los registros de `reclamo`.

**Acceso:** todos los roles

**Respuesta `200`**

```json
[
  {
    "id_reclamo": 1,
    "observaciones": "La leche entregada estaba próxima a vencer.",
    "tipo_reclamo": "Producto en mal estado",
    "dni_cliente": "0801199012345",
    "id_empleado": 1
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/complaints
```

### `GET` /api/complaints/{id}

Obtiene un registro por su llave.

**Acceso:** todos los roles

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del reclamo (`id_reclamo`) |

**Respuesta `200`**

```json
{
  "id_reclamo": 1,
  "observaciones": "La leche entregada estaba próxima a vencer.",
  "tipo_reclamo": "Producto en mal estado",
  "dni_cliente": "0801199012345",
  "id_empleado": 1
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/complaints/1
```

### `POST` /api/complaints

Inserta un registro nuevo.

**Acceso:** Administrador, Cajero

**Cuerpo de la petición**

```json
{
  "observaciones": "El producto llegó con el empaque abierto.",
  "tipo_reclamo": "Devolución",
  "dni_cliente": "0501198567890",
  "id_empleado": 3
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Guardado",
  "id": 11
}
```

`id` es el valor autoincremental generado.

**Respuesta `500`:** falta un campo requerido, llave duplicada, llave foránea inexistente o no se cumple una restricción.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/complaints \
  -H "Content-Type: application/json" \
  -d '{"observaciones": "El producto llegó con el empaque abierto.", "tipo_reclamo": "Devolución", "dni_cliente": "0501198567890", "id_empleado": 3}'
```

### `POST` /api/complaints/{id}

Actualiza un registro. Solo se modifican los campos enviados.

**Acceso:** Administrador, Cajero

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del reclamo (`id_reclamo`) |

**Cuerpo de la petición**

```json
{
  "tipo_reclamo": "Producto en mal estado"
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Actualizado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/complaints/1 \
  -H "Content-Type: application/json" \
  -d '{"tipo_reclamo": "Producto en mal estado"}'
```

### `DELETE` /api/complaints/{id}

Elimina un registro.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del reclamo (`id_reclamo`) |

**Respuesta `200`**

```json
{
  "message": "Registro Eliminado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/complaints/1
```

[↑ Volver al índice](#índice)

---

## Detalle de pedidos

Productos de cada pedido (relación N a M entre `pedido` y `producto`). Llave compuesta: `id_pedido` + `id_producto`.

**Tabla:** `detalle_pedido` · **Ruta base:** `/api/order-details`

Solo consulta. El detalle se registra con la venta ([`POST /api/orders/checkout`](#post-apiorderscheckout)), que calcula cada `sub_total` en el servidor y descuenta el stock. No se modifica después: para cancelar una venta se [anula su comprobante](#post-apireceiptsidvoid).

### Esquema

| Campo | Tipo | Requerido al insertar | Notas |
|---|---|:---:|---|
| `id_pedido` | integer | Sí | Parte de la llave. FK → `pedido.id_pedido`. |
| `id_producto` | integer | Sí | Parte de la llave. FK → `producto.id_producto`. |
| `cantidad` | integer | Sí | Debe ser > 0. |
| `sub_total` | decimal(12,2) | No | Lo calcula el servidor al vender: `cantidad × precio_venta`. |

### `GET` /api/order-details

Lista todos los registros de `detalle_pedido`.

**Acceso:** todos los roles

**Respuesta `200`**

```json
[
  {
    "id_pedido": 1,
    "id_producto": 1,
    "cantidad": 2,
    "sub_total": "210.00"
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/order-details
```

### `GET` /api/order-details/{orderId}/{productId}

Obtiene un registro por su llave.

**Acceso:** todos los roles

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `orderId` | integer | Id del pedido (`id_pedido`) |
| `productId` | integer | Id del producto (`id_producto`) |

**Respuesta `200`**

```json
{
  "id_pedido": 1,
  "id_producto": 1,
  "cantidad": 2,
  "sub_total": "210.00"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/order-details/1/1
```

[↑ Volver al índice](#índice)

---

## Detalle de proveedores

Qué proveedor vende cada producto y a qué precio (relación N a M entre `producto` y `proveedor`). Llave compuesta: `id_producto` + `id_proveedor`.

**Tabla:** `detalle_proveedores` · **Ruta base:** `/api/product-suppliers`

### Esquema

| Campo | Tipo | Requerido al insertar | Notas |
|---|---|:---:|---|
| `id_producto` | integer | Sí | Parte de la llave. FK → `producto.id_producto`. |
| `id_proveedor` | integer | Sí | Parte de la llave. FK → `proveedor.id_proveedor`. |
| `precio_proveedor` | decimal(10,2) | Sí | Debe ser >= 0. |

### `GET` /api/product-suppliers

Lista todos los registros de `detalle_proveedores`.

**Acceso:** todos los roles

**Respuesta `200`**

```json
[
  {
    "id_producto": 1,
    "id_proveedor": 1,
    "precio_proveedor": "85.00"
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/product-suppliers
```

### `GET` /api/product-suppliers/{productId}/{supplierId}

Obtiene un registro por su llave.

**Acceso:** todos los roles

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `productId` | integer | Id del producto (`id_producto`) |
| `supplierId` | integer | Id del proveedor (`id_proveedor`) |

**Respuesta `200`**

```json
{
  "id_producto": 1,
  "id_proveedor": 1,
  "precio_proveedor": "85.00"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/product-suppliers/1/1
```

### `POST` /api/product-suppliers

Inserta un registro nuevo.

**Acceso:** Administrador

**Cuerpo de la petición**

```json
{
  "id_producto": 3,
  "id_proveedor": 1,
  "precio_proveedor": 61.5
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Guardado"
}
```

**Respuesta `500`:** falta un campo requerido, llave duplicada, llave foránea inexistente o no se cumple una restricción.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/product-suppliers \
  -H "Content-Type: application/json" \
  -d '{"id_producto": 3, "id_proveedor": 1, "precio_proveedor": 61.5}'
```

### `POST` /api/product-suppliers/{productId}/{supplierId}

Actualiza un registro. Solo se modifican los campos enviados.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `productId` | integer | Id del producto (`id_producto`) |
| `supplierId` | integer | Id del proveedor (`id_proveedor`) |

**Cuerpo de la petición**

```json
{
  "precio_proveedor": 60.0
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Actualizado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/product-suppliers/1/1 \
  -H "Content-Type: application/json" \
  -d '{"precio_proveedor": 60.0}'
```

### `DELETE` /api/product-suppliers/{productId}/{supplierId}

Elimina un registro.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `productId` | integer | Id del producto (`id_producto`) |
| `supplierId` | integer | Id del proveedor (`id_proveedor`) |

**Respuesta `200`**

```json
{
  "message": "Registro Eliminado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/product-suppliers/1/1
```

[↑ Volver al índice](#índice)

---

## Órdenes de compra

Pedidos a proveedores. Es la única forma de que ingresen productos al inventario.

**Tablas:** `orden_compra` y `detalle_orden_compra` · **Ruta base:** `/api/purchase-orders`

Flujo de estados:

| Estado | Qué significa | Siguiente paso |
|---|---|---|
| `pendiente` | Se registró la orden y espera la aprobación del Administrador. Se puede modificar. | Aprobar o anular |
| `aprobada` | El Administrador revisó y fijó el precio de venta de cada producto. | Recibir o anular |
| `recibida` | Llegó la mercadería: se sumó el `stock` y se aplicaron el costo y el precio de venta aprobados. Ya no se modifica. | Anular (solo Administrador, retira del stock lo que ingresó) |
| `anulada` | Cancelada, con fecha y motivo. Se conserva como historial. | — |

Reglas que valida el servidor:

- el proveedor debe existir y **vender cada producto** (debe estar asociado en [Detalle de proveedores](#detalle-de-proveedores));
- cada cantidad es un entero mayor que 0 y un producto no se repite en la misma orden;
- `precio_compra` es opcional: si no se envía, se usa el `precio_proveedor` registrado;
- `sub_total` y `total` los calcula el servidor;
- el empleado que registra, aprueba o recibe es el del usuario que inició sesión;
- todo se hace en una transacción: si algo falla no se guarda nada.

**Acceso:**

| Operación | Roles |
|---|---|
| Consultar | Administrador, Comprador, Bodeguero |
| Registrar una orden y modificarla mientras está pendiente (productos, cantidades y precios de compra) | Comprador |
| Anular una orden pendiente o aprobada | Administrador, Comprador |
| Aprobar (fijar precios de venta) | Administrador |
| Recibir la mercadería | Bodeguero |
| Anular una orden ya recibida | Administrador |

Así quien compra (Comprador) no es quien aprueba los precios (Administrador) ni quien da entrada a la mercadería (Bodeguero).

### Esquema

**`orden_compra`**

| Campo | Tipo | Notas |
|---|---|---|
| `id_orden_compra` | integer | Autoincremental. |
| `id_proveedor` | integer | FK → `proveedor.id_proveedor`. |
| `id_empleado` | integer | FK → `empleado.id_empleado`. Quién la registró (lo pone el servidor). |
| `fecha_creacion` | datetime | Por defecto la fecha y hora actual. |
| `estado` | string | `pendiente`, `aprobada`, `recibida` o `anulada`. |
| `total` | decimal(12,2) | Lo calcula el servidor. |
| `observaciones` | string(300) | Opcional. |
| `fecha_aprobacion` | datetime | Cuándo se aprobó. |
| `id_empleado_aprueba` | integer | FK → `empleado.id_empleado`. Quién la aprobó. |
| `fecha_recepcion` | datetime | Cuándo se recibió. |
| `id_empleado_recibe` | integer | FK → `empleado.id_empleado`. Quién la recibió. |
| `fecha_anulacion` | datetime | Cuándo se anuló. |
| `motivo_anulacion` | string(200) | Motivo de la anulación. |
| `nombre_proveedor`, `nombre_empleado`, `nombre_empleado_aprueba`, `nombre_empleado_recibe` | string | Solo lectura. |
| `productos`, `unidades` | integer | Solo lectura: cantidad de productos distintos y de unidades. |

**`detalle_orden_compra`** (llave compuesta `id_orden_compra` + `id_producto`)

| Campo | Tipo | Notas |
|---|---|---|
| `id_producto` | integer | FK → `producto.id_producto`. |
| `cantidad` | integer | Mayor que 0. |
| `precio_compra` | decimal(10,2) | Mayor o igual que 0. |
| `sub_total` | decimal(12,2) | `cantidad × precio_compra` (lo calcula el servidor). |
| `precio_venta` | decimal(10,2) | Precio de venta aprobado; se aplica al producto al recibir. Mayor que 0 y no menor que `precio_compra`. |

### `GET` /api/purchase-orders

Lista las órdenes, de la más reciente a la más antigua.

**Respuesta `200`**

```json
[
  {
    "id_orden_compra": 3,
    "id_proveedor": 3,
    "id_empleado": 5,
    "fecha_creacion": "2026-11-25 11:00:00",
    "estado": "pendiente",
    "total": "3348.00",
    "observaciones": "Pedido semanal",
    "fecha_recepcion": null,
    "id_empleado_recibe": null,
    "fecha_anulacion": null,
    "motivo_anulacion": null,
    "nombre_proveedor": "Importadora La Económica",
    "nombre_empleado": "Luis Ramírez Pineda",
    "nombre_empleado_recibe": null,
    "productos": 3,
    "unidades": 104
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/purchase-orders
```

### `GET` /api/purchase-orders/{id}

Obtiene la orden con sus productos en `detalle`. Cada línea incluye el nombre y el stock del producto, su costo y precio de venta vigentes (`costo_actual`, `venta_actual`) y `precio_sugerido` = `precio_compra` × 1.25, para la revisión de precios al aprobar.

**Respuesta `200`**

```json
{
  "id_orden_compra": 3,
  "id_proveedor": 3,
  "estado": "pendiente",
  "total": "3348.00",
  "nombre_proveedor": "Importadora La Económica",
  "detalle": [
    { "id_producto": 3, "nombre": "Aceite Vegetal 1 L", "marca": "Dorado", "stock": 80, "cantidad": 24, "precio_compra": "62.00", "sub_total": "1488.00",
      "precio_venta": null, "costo_actual": "62.00", "venta_actual": "78.00", "precio_sugerido": "77.50" }
  ]
}
```

**Respuesta `404`:** la orden no existe.

```bash
curl -b cookies.txt http://localhost:3000/api/purchase-orders/3
```

### `POST` /api/purchase-orders

Registra una orden en estado `pendiente` (todavía no suma stock).

**Cuerpo de la petición**

| Campo | Tipo | Requerido | Notas |
|---|---|:---:|---|
| `id_proveedor` | integer | Sí |  |
| `observaciones` | string | No | Máximo 300 caracteres. |
| `productos` | array | Sí | Al menos uno: `{ id_producto, cantidad, precio_compra? }`. |

```json
{
  "id_proveedor": 1,
  "observaciones": "Reabastecimiento",
  "productos": [
    { "id_producto": 1, "cantidad": 10 },
    { "id_producto": 2, "cantidad": 4, "precio_compra": 36.5 }
  ]
}
```

**Respuesta `200`**

```json
{
  "message": "Orden de compra registrada",
  "id": 4,
  "total": "996.00"
}
```

**Respuesta `400`**

```json
{
  "message": "Distribuidora Central S.A. no vende Aceite Vegetal 1 L. Asócielo primero en Detalle de proveedores."
}
```

También responde `400` si falta el proveedor o los productos, si una cantidad no es un entero mayor que 0, si un precio es negativo o si un producto se repite.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/purchase-orders \
  -H "Content-Type: application/json" \
  -d '{"id_proveedor": 1, "productos": [{"id_producto": 1, "cantidad": 10}]}'
```

### `POST` /api/purchase-orders/{id}

Modifica una orden **pendiente**. Solo el Comprador: el Administrador no cambia cantidades ni precios de compra, solo fija los precios de venta al [aprobar](#post-apipurchase-ordersidapprove). Recibe el mismo cuerpo que al registrar y reemplaza el proveedor, las observaciones y todos los productos.

**Respuesta `200`**

```json
{
  "message": "Registro Actualizado",
  "total": "1020.00"
}
```

**Respuesta `400`**

```json
{
  "message": "Solo se modifican órdenes pendientes (esta está recibida)"
}
```

### `POST` /api/purchase-orders/{id}/approve

Aprueba una orden `pendiente` y guarda el precio de venta de cada producto. El precio **no cambia todavía**: se aplica al recibir la mercadería.

**Acceso:** Administrador

**Cuerpo de la petición**

```json
{
  "precios": [
    { "id_producto": 3, "precio_venta": 80.0 },
    { "id_producto": 7, "precio_venta": 25.0 }
  ]
}
```

Cada precio debe ser mayor que 0 y no menor que el `precio_compra` de la línea. Si un producto de la orden no viene en `precios`, se conserva su precio de venta actual; si no tiene o su margen quedaría por debajo del 10 %, se usa el sugerido (`precio_compra` × 1.25).

**Respuesta `200`**

```json
{
  "message": "Orden de compra aprobada",
  "productos": 3
}
```

**Respuesta `400`**

```json
{
  "message": "El precio de venta de Aceite Vegetal 1 L (L 60.00) no puede ser menor que su costo (L 62.00)"
}
```

También responde `400` si la orden no está pendiente o si un producto no pertenece a la orden. **`403`:** el usuario no es Administrador.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/purchase-orders/3/approve \
  -H "Content-Type: application/json" \
  -d '{"precios": [{"id_producto": 3, "precio_venta": 80.0}]}'
```

### `POST` /api/purchase-orders/{id}/receive

Recibe una orden `aprobada` (solo el Bodeguero): la marca como `recibida`, **suma cada cantidad al `stock`** y aplica al producto el **costo de esta orden** (`precio_compra`) y el **precio de venta aprobado**. Guarda la fecha y el empleado que la recibió.

Anular después una orden recibida no devuelve los precios anteriores.

**Respuesta `200`**

```json
{
  "message": "Mercadería recibida",
  "productos": 2,
  "unidades": 14
}
```

**Respuesta `400`**

```json
{
  "message": "La orden todavía no está aprobada por el administrador"
}
```

También responde `400` si la orden ya está recibida o anulada.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/purchase-orders/4/receive
```

### `POST` /api/purchase-orders/{id}/void

Anula una orden `pendiente` o `aprobada`. Si estaba `recibida`, retira del stock las unidades que ingresaron (solo el Administrador, y solo si todavía hay stock suficiente).

**Cuerpo de la petición**

| Campo | Tipo | Requerido | Notas |
|---|---|:---:|---|
| `motivo` | string | Sí | Entre 5 y 200 caracteres. |

**Respuesta `200`**

```json
{
  "message": "Orden de compra anulada",
  "stock_revertido": true
}
```

**Respuesta `400`**

```json
{
  "message": "No se puede anular: de Arroz Blanco 5 lb ingresaron 12 unidades y solo quedan 5 en stock"
}
```

También responde `400` si falta el motivo o la orden ya está anulada.

**Respuesta `403`:** un Bodeguero intenta anular, o un Comprador intenta anular una orden ya recibida.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/purchase-orders/4/void \
  -H "Content-Type: application/json" \
  -d '{"motivo": "Mercadería dañada"}'
```

[↑ Volver al índice](#índice)

---

## Usuarios

Usuarios del sistema (relación 1 a 1 con `empleado`). La contraseña se guarda como hash **bcrypt** y `contrasena_hash` **nunca** se devuelve.

**Tabla:** `usuarios` · **Ruta base:** `/api/users` · **Acceso:** solo Administrador (todas las operaciones)

### Esquema

| Campo | Tipo | Notas |
|---|---|---|
| `id_usuario` | integer | Autoincremental. |
| `id_empleado` | integer | FK → `empleado.id_empleado`. Único (un usuario por empleado). |
| `nombre_empleado` | string | Solo lectura: nombre y apellidos del empleado. |
| `nombre_usuario` | string(50) | Único. |
| `contrasena_hash` | string(255) | Hash bcrypt. Nunca se devuelve ni se puede enviar. |
| `rol` | enum | `Administrador`, `Cajero`, `Bodeguero`, `Comprador`. |
| `estado` | enum | `activo` (por defecto), `inactivo`, `bloqueado`. |
| `intentos_fallidos` | integer | Contraseñas incorrectas seguidas. Al llegar a 5 se aplica el bloqueo temporal. |
| `bloqueado_hasta` | datetime | Fin del bloqueo temporal. `null` si no está bloqueado. |
| `minutos_bloqueo` | integer | Solo lectura: minutos que faltan del bloqueo temporal (0 si no está bloqueado). |
| `ultimo_acceso` | datetime | Último inicio de sesión correcto. `null` si nunca ha iniciado sesión. |
| `fecha_creacion` | datetime | Automática. |

### `GET` /api/users

Lista todos los usuarios con el nombre del empleado.

**Acceso:** Administrador

**Respuesta `200`**

```json
[
  {
    "id_usuario": 1,
    "id_empleado": 1,
    "nombre_empleado": "Carlos Mejía Rivera",
    "nombre_usuario": "cmejia",
    "rol": "Administrador",
    "estado": "activo",
    "intentos_fallidos": 0,
    "ultimo_acceso": "2026-11-18 18:52:17",
    "fecha_creacion": "2026-11-18 18:40:00"
  }
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/users
```

### `GET` /api/users/{id}

Obtiene un usuario.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del usuario (`id_usuario`) |

**Respuesta `200`**

```json
{
  "id_usuario": 1,
  "id_empleado": 1,
  "nombre_empleado": "Carlos Mejía Rivera",
  "nombre_usuario": "cmejia",
  "rol": "Administrador",
  "estado": "activo",
  "intentos_fallidos": 0,
  "ultimo_acceso": "2026-11-18 18:52:17",
  "fecha_creacion": "2026-11-18 18:40:00"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt http://localhost:3000/api/users/1
```

### `POST` /api/users

Crea un usuario. La contraseña se recibe en texto plano y se guarda como hash bcrypt.

**Acceso:** Administrador

**Campos del cuerpo**

| Campo | Tipo | Requerido | Notas |
|---|---|:---:|---|
| `id_empleado` | integer | Sí | El empleado no debe tener usuario. |
| `nombre_usuario` | string(50) | Sí | Único. |
| `contrasena` | string | Sí | Mínimo 8 caracteres. |
| `rol` | enum | Sí | `Administrador`, `Cajero`, `Bodeguero` o `Comprador`. |
| `estado` | enum | No | Por defecto `activo`. |

**Cuerpo de la petición**

```json
{
  "id_empleado": 6,
  "nombre_usuario": "lpaz",
  "contrasena": "Cajero04*",
  "rol": "Cajero"
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Guardado",
  "id": 6
}
```

**Respuesta `400`** — también si falta un campo, el estado es inválido o la contraseña es corta

```json
{
  "message": "rol inválido. Valores permitidos: Administrador, Cajero, Bodeguero, Comprador"
}
```

**Respuesta `500`** — `ER_DUP_ENTRY` si el `nombre_usuario` ya existe o el empleado ya tiene usuario; `ER_NO_REFERENCED_ROW_2` si el empleado no existe



```bash
curl -b cookies.txt -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"id_empleado": 6, "nombre_usuario": "lpaz", "contrasena": "Cajero04*", "rol": "Cajero"}'
```

### `POST` /api/users/{id}

Actualiza un usuario. Solo acepta `nombre_usuario`, `rol` y `estado`; cualquier otro campo (incluida la contraseña) se ignora.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del usuario (`id_usuario`) |

**Campos del cuerpo**

| Campo | Tipo | Requerido | Notas |
|---|---|:---:|---|
| `nombre_usuario` | string(50) | No |  |
| `rol` | enum | No |  |
| `estado` | enum | No | Enviar `activo` **desbloquea** al usuario y reinicia `intentos_fallidos` a 0. |

**Cuerpo de la petición**

```json
{
  "estado": "activo"
}
```

**Respuesta `200`**

```json
{
  "message": "Registro Actualizado"
}
```

**Respuesta `400`** — también si el rol o el estado son inválidos

```json
{
  "message": "Debe enviar al menos uno de: nombre_usuario, rol, estado"
}
```

**Respuesta `400`** — el administrador intenta cambiarse a sí mismo

```json
{
  "message": "No puede quitarse el rol de administrador ni desactivar su propio usuario"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/users/2 \
  -H "Content-Type: application/json" \
  -d '{"estado":"activo"}'
```

### `POST` /api/users/{id}/unlock

Desbloquea a un usuario: quita el bloqueo temporal, reinicia `intentos_fallidos` a 0 y, si su `estado` era `bloqueado`, lo pasa a `activo`.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del usuario (`id_usuario`) |

**Respuesta `200`**

```json
{
  "message": "Usuario desbloqueado"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/users/4/unlock
```

### `POST` /api/users/{id}/password

Restablece la contraseña de un usuario sin conocer la actual.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del usuario (`id_usuario`) |

**Campos del cuerpo**

| Campo | Tipo | Requerido | Notas |
|---|---|:---:|---|
| `contrasena_nueva` | string | Sí | Mínimo 8 caracteres. |

**Cuerpo de la petición**

```json
{
  "contrasena_nueva": "Reset2026*"
}
```

**Respuesta `200`**

```json
{
  "message": "Contraseña restablecida"
}
```

**Respuesta `400`**

```json
{
  "message": "La contraseña debe tener al menos 8 caracteres"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

> **Nota:** No cambia el `estado`: si el usuario está bloqueado, también hay que desbloquearlo.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/users/2/password \
  -H "Content-Type: application/json" \
  -d '{"contrasena_nueva":"Reset2026*"}'
```

### `DELETE` /api/users/{id}

Elimina un usuario.

**Acceso:** Administrador

**Parámetros de ruta**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `id` | integer | Id del usuario (`id_usuario`) |

**Respuesta `200`**

```json
{
  "message": "Registro Eliminado"
}
```

**Respuesta `400`**

```json
{
  "message": "No puede eliminar su propio usuario"
}
```

**Respuesta `404`**

```json
{
  "message": "Registro no encontrado"
}
```

> **Nota:** Para quitar el acceso conservando el historial es preferible actualizar `estado` a `inactivo`.

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/users/2
```

[↑ Volver al índice](#índice)

---

## Roles

Roles fijos del sistema (`constants/roles.js`). Sirve para llenar listas desplegables en el frontend.

### `GET` /api/roles

Lista los roles disponibles.

**Acceso:** Administrador

**Respuesta `200`**

```json
[
  "Administrador",
  "Cajero",
  "Bodeguero",
  "Comprador"
]
```

```bash
curl -b cookies.txt http://localhost:3000/api/roles
```

[↑ Volver al índice](#índice)
