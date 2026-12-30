Miembros:
* Barrientos, Juan Pablo: Leg 45838
* Marti, Sebastian: Leg 45852
* Zonta, Sebastian: Leg 45712
* Cervillera, Tomas: Leg 45799

**Modelo de datos**

![unknown](https://user-images.githubusercontent.com/63053666/161178812-cc688d71-a81c-4780-b409-74f31cedfaab.png)

## Enunciado general

Trabajo práctico de TTADS: construir el backend de un diario online («Fake News»). Los usuarios se registran y autentican con JWT (roles `Client`, `Author` o `Admin`): los autores/admin publican notas periodísticas —las notas exclusivas (`requiresSubscription`) se avisan por email a los suscriptores—, los administradores cargan encuestas diarias que los usuarios votan, y existen catálogos de categorías, provincias y ciudades, precios de suscripción por fecha efectiva y datos del clima. La API REST propia es consumida por el frontend EJS de este repositorio y por el frontend Angular (`tp-frontend`).

## ABMC

Expuestos por la API REST (base `/api`). Atributos según los modelos Sequelize de `src/models/`; **PK/FK** en negrita; `destroyTime` (baja lógica, donde el modelo lo define) se omite por transversal:

Users (`/api/users`):

* **Id**
* Name
* Surname
* UserName
* Email
* Password
* Role
* PhoneNumber
* Subscribed
* PostPermission
* Path_img
* Bio

Categories

* **Id**
* Name

Provinces

* **Id**
* Name

Cities (`/api/city`):

* **Id**
* Name
* **ProvinceId** (relación con Provinces)

Subscriptions (precios de suscripción, `/api/subscription_prices`): ABMC completo — `GET /`, `GET /:effectiveDate`, `POST /`, `PUT /:effectiveDate` (actualiza el precio, solo `Admin`), `DELETE /:effectiveDate`.

* Price
* **EffectiveDate**

Posts

* **Id**
* **UserId**
* **CategoryId**
* **ProvinceId**
* Title
* Body
* RequiresSubscription
* Path_img
* Clicks
* PostDate

Polls

* **Id**
* **CategoryId**
* Description
* PollDate

Poll_Values

* **Id**
* **PollId**
* Description

User_Votes

* **UserId**
* **PollId**
* **PollValueId**


Listados:

* **Listado Simple:** mostrar todos los usuarios — `GET /api/users` (solo rol `Admin`).
* **Listado Complejo 1:** mostrar todas las notas periodísticas — `GET /api/posts`, con filtros opcionales por query: `autorId`, `categoryId`, `provinceId` y `title` (búsqueda por substring en el título). Cada nota incluye su autor (usuario), categoría y provincia.
* **Listado Complejo 2:** mostrar todas las encuestas — `GET /api/polls`, con filtro opcional por query: `categoryId`.

Detalles:

**Detalle 1: Nota** — `GET /api/posts/:id/autor`

* Parámetro: `:id` (identificador de la nota, obtenido de un elemento del Listado Complejo 1).
* Entidades relacionadas: `Posts` + `User` (autor) + `Categories` + `Provinces`.
* Devuelve la nota (Title, Body, RequiresSubscription, Path_img, Clicks, PostDate) junto con los datos públicos del autor (Name, Surname, Bio, etc.; sin Password, Email ni PhoneNumber), el Name de la categoría y el Name de la provincia. Además —más datos que cualquier elemento del Listado Complejo 1— incluye `authorStats` (totales del autor: cantidad de notas y clicks sumados), `authorRecentPosts` (últimas 5 notas del autor, con su categoría) y `relatedPosts` (5 notas más clickeadas de la misma categoría), ambos sin la nota consultada. Son campos aditivos: no cambian los que ya consumen los frontends.

**Detalle 2: Usuario Autor** — `GET /api/users/:id/posts`

* Parámetro: `:id` (identificador del autor, obtenido de un elemento del listado de notas).
* Entidades relacionadas: `User` + `Posts` (con la `Category` de cada nota).
* Devuelve los datos del autor (Name, Surname, Email, Bio, etc.) y las notas escritas por ese autor.

**Detalle 3: Encuesta** — `GET /api/polls/:id`

* Parámetro: `:id` (identificador de la encuesta, obtenido del Listado Complejo 2).
* Entidades relacionadas: `Polls` + `Categories` + `Poll_Values` + `User_Votes` (`include: { all: true }`).
* Devuelve la encuesta (Description, PollDate) con su categoría, sus valores de respuesta y los votos de los usuarios.

**Detalle 4: Autor** — `GET /api/authors/:id/detail` *(detalle adicional: «Autor» no tiene ABMC propio)*

* Parámetro: `:id` (identificador del autor, obtenido de `userId`/`user.id` en un elemento del Listado Complejo 1).
* Entidades relacionadas: `User` (autor) + `Posts` + `Categories` + `Provinces`.
* Devuelve los datos públicos del autor (sin Password, Email ni PhoneNumber; 404 si el usuario no existe o su rol no es `Author`/`Admin`), `stats` (total de notas, clicks sumados, cantidad de categorías/provincias y primera/última fecha), sus notas (con categoría y provincia) y el desglose por categoría y por provincia (`postsCount` y `totalClicks` de cada una). Lectura pública, igual que las notas.

## B5 — Frontend que invoca a la API (este repo)

El frontend EJS servido por este mismo proceso (`src/core/views/body/`) **no lee la base de datos**: los controllers de `src/presentation/controllers/Navigation/` solo entregan el shell HTML y los datos los pide el navegador a la API REST propia, con URLs relativas (sin host/puerto hardcodeados):

| Pantalla | Invocación desde el navegador | Qué muestra |
|---|---|---|
| Listado (`GET /home`) | `GET /api/posts` | Tabla de noticias (título, cuerpo, autor) |
| Detalle (`GET /posts/show/:id`) | `GET /api/posts/:id/autor` al clickear una fila | Post + autor (nombre, apellido, bio) + categoría + provincia + fecha/clicks/imagen |
| Crear (`GET /create`) | `GET /api/categories`, `GET /api/provinces` y `POST /api/posts` (multipart) | Alta de noticia |
| Editar (`GET /posts/edit/:id`) | precarga con `GET /api/posts/:id/autor` y guarda con `PUT /api/posts/:id` (multipart) | Edición de noticia |
| Borrar (botón en el detalle) | `DELETE /api/posts/:id` | Baja de noticia |

Auth: las lecturas (`GET` de posts/categories/provinces/polls/weather) son públicas — `publicReads` en `src/presentation/routes/index.ts` — porque el diario se lee sin login, igual que `tp-frontend` (Angular). Las escrituras de posts exigen `Authorization: Bearer <JWT>` de rol `Author`/`Admin` (se toma de `localStorage.token`); sin token responden 401 y sin rol 403. El autor de un post nuevo es el `id_user` del JWT (el servidor ignora cualquier `userId` del cliente) y solo el dueño o un `Admin` puede editar/borrar. El `User` embebido en las lecturas públicas nunca expone `password`, `email` ni `phoneNumber`. `GET /api/weather/currentWeather` y `/forecast` son públicos; la `WEATHERAPIKEY` ya no se expone por ningún endpoint.

Verificación para la defensa: `npx tsc --noEmit` (exit 0), levantar con `npm run build && npm start`, abrir `/home`, y en DevTools → Network se ven `GET /api/posts` y, al clickear una noticia, `GET /api/posts/:id/autor`.

## B8 — Correcciones de calidad y diseño de API

* Escrituras de catálogos (categorías, provincias, ciudades), encuestas, valores de encuesta y precios de suscripción: solo rol `Admin` (las lecturas de categorías, provincias y encuestas son públicas). Las altas devuelven `201`.
* Cableado completo de rutas: `poll_values` (`GET /`, `PUT /:id`, `DELETE /:id`), `cities` (`GET /:id`, `POST`, `PUT`, `DELETE`) y `subscription_prices` (`GET /`, `GET /:effectiveDate`, `POST /`, `PUT /:effectiveDate`, `DELETE /:effectiveDate` — el `PUT` completa el ABMC simple que faltaba). Corregido el bug de `getPriceByDate` (buscaba `req.params` completo en vez de `:effectiveDate`) y el contrato de alta (ahora `effectiveDate` + `price`, como el modelo).
* Contraseñas: hash PBKDF2-SHA256 con salt por contraseña (`src/auth/password.ts`), columna ensanchada a 255 (migración `20261229230000-widen-user-password`: ejecutar en bases existentes). El login acepta las contraseñas legacy en texto plano y las actualiza al formato hasheado; las respuestas de usuario ya no incluyen `password` y `changePassword` espera el `update`.
* ESLint: corregidas las rutas de `ignores` (JS vendoreado en `resources/` y migrations/seeders fuera de alcance) y los tipos `any`/`{}`/`require` de los controllers: de 518 errores a 0 (`npx tsc --noEmit` exit 0).

## Correcciones de residuales (externos 1–4)

* **Lint (1):** ESLint en 0 errores en todo el repo (tipado del helper de Cloudinary en `userControllers`, import estático de `pg` con `@types/pg`, script de Supabase portado a ESM `.mjs`) y paso de `eslint` agregado al workflow de build.
* **Registro y contraseña (2):** `POST /api/users` público fuerza rol `Client` (ignora el `role` del body; solo un JWT `Admin` válido puede crear usuarios con otro rol, validado contra `Client`/`Author`/`Admin`, con alta por allowlist de campos). `PUT /api/users/password/change` toma la identidad del JWT —el `id`/`userId` del body solo lo puede usar un `Admin` sobre otra cuenta (403 para el resto)—, lo que además acepta la forma `{userId}` que manda el frontend Angular. `GET /api/user_votes?userId=&pollId=` es la consulta REST del voto de un usuario en una encuesta (`POST /user_votes/getOne` queda como alias de compatibilidad para el sidebar de Angular). `POST /api/subscription_prices` ante una fecha soft-deleted restaura la fila con el precio nuevo (201) en vez de chocar con la PK; si la fecha está activa devuelve 409.
* **Lecturas públicas (3):** `GET` de `city`, `poll_values`, `subscription_prices` y `user_votes` ya no exigen JWT, igual que posts/categorías/provincias/polls/weather. Las escrituras siguen autenticadas y restringidas por rol según cada recurso (votar sigue requiriendo usuario autenticado).
* **GET sin efectos secundarios (4):** el detalle de nota ya no incrementa `clicks` al leer; la vista se registra con `POST /api/posts/:id/view` (público, sin JWT), que suma un click de forma atómica y devuelve la nota.

## Entrega final (B7)

* Tag anotado: `v1.0.1` (coincide con `version` de `package.json`), creado sobre el commit `13af2d9` (`docs: registrar tag de entrega final (B7)`).
* URL del tag: https://github.com/Juan-Pablo-Barrientos/tp-backend/releases/tag/v1.0.1
* Esa URL es la que debe enviarse por email y Telegram a los profesores para la entrega final.
* Verificación local: `git ls-remote --tags origin v1.0.1` y `git show v1.0.1`.
