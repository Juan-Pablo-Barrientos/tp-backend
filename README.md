Miembros:
* Barrientos, Juan Pablo: Leg 45838
* Marti, Sebastian: Leg 45852
* Zonta, Sebastian: Leg 45712
* Cervillera, Tomas: Leg 45799

**Modelo de datos**

![unknown](https://user-images.githubusercontent.com/63053666/161178812-cc688d71-a81c-4780-b409-74f31cedfaab.png)

Resumen
* En este trabajo practico de TTADS vamos a realizar un diario online, en este los usuarios periodistas van a poder cargar notas periodisticas y los administradores van a poder cargar encuestas que los usuarios van a poder responder. Los usuarios van a poder subscribirse para recibir noticias por email y acceso a noticias exclusivas.

ABMC:

Users:

* **Id**
* Name
* Surname
* UserName
* Role
* Telephone
* subscribedUntil

Categories

* **Id**
* Name

Provinces

* **Id**
* Name

Subscriptions:

* Price
* **EffectiveDate**

Posts

* **Id**
* UserId
* CategoryId
* ProvinceId
* Title
* Body
* RequiresSubscription

Polls

* **Id**
* CategoryId
* Description

Poll_Values

* **Id**
* PollId
* Description

User_Votes

* **UserId**
* **PollId**
* **PollValueId**


Listado:

* Listado Simple: Mostrar todos los usuarios

* Listado Complejo 1: Mostrar todas las notas periodisticas filtradas por autor/categoria

* Listado Complejo 2: Mostrar todas las encuestas filtradas por categoria

Detalle 1:

Nota

* Heading
* Body

Detalle 2:

Usuario Autor

* Notas escritas por el autor
* Biografia del autor

## B5 — Frontend que invoca a la API (este repo)

El frontend EJS servido por este mismo proceso (`src/core/views/body/`) **no lee la base de datos**: los controllers de `src/presentation/controllers/Navigation/` solo entregan el shell HTML y los datos los pide el navegador a la API REST propia, con URLs relativas (sin host/puerto hardcodeados):

| Pantalla | Invocación desde el navegador | Qué muestra |
|---|---|---|
| Listado (`GET /home`) | `GET /api/posts` | Tabla de noticias (título, cuerpo, autor) |
| Detalle (`GET /posts/show/:id`) | `GET /api/posts/:id/autor` al clickear una fila | Post + autor (nombre, apellido, bio) + categoría + provincia + fecha/clicks/imagen |
| Crear (`GET /create`) | `GET /api/categories`, `GET /api/provinces` y `POST /api/posts` (multipart) | Alta de noticia |
| Editar (`GET /posts/edit/:id`) | precarga con `GET /api/posts/:id/autor` y guarda con `PUT /api/posts/:id` (multipart) | Edición de noticia |
| Borrar (botón en el detalle) | `DELETE /api/posts/:id` | Baja de noticia |

Auth: las lecturas (`GET` de posts/categories/provinces/weather) son públicas — `publicReads` en `src/presentation/routes/index.ts` — porque el diario se lee sin login, igual que `tp-frontend` (Angular). Las escrituras de posts exigen `Authorization: Bearer <JWT>` de rol `Author`/`Admin` (se toma de `localStorage.token`); sin token responden 401 y sin rol 403. El autor de un post nuevo es el `id_user` del JWT (el servidor ignora cualquier `userId` del cliente) y solo el dueño o un `Admin` puede editar/borrar. El `User` embebido en las lecturas públicas nunca expone `password`, `email` ni `phoneNumber`. `GET /api/weather/currentWeather` y `/forecast` son públicos; la `WEATHERAPIKEY` ya no se expone por ningún endpoint.

Verificación para la defensa: `npx tsc --noEmit` (exit 0), levantar con `npm run build && npm start`, abrir `/home`, y en DevTools → Network se ven `GET /api/posts` y, al clickear una noticia, `GET /api/posts/:id/autor`.

## Entrega final (B7)

* Tag anotado: `v1.0.1` (coincide con `version` de `package.json`), creado sobre este commit.
* URL del tag: https://github.com/Juan-Pablo-Barrientos/tp-backend/releases/tag/v1.0.1
* Esa URL es la que debe enviarse por email y Telegram a los profesores para la entrega final.
* Verificación local: `git ls-remote --tags origin v1.0.1` y `git show v1.0.1`.
