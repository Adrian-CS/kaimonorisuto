# 🥕 Lista de la compra / 買い物リスト

Lista de la compra compartida, pensada para el móvil, en **español, japonés e
inglés**. Cada artículo puede llevar una **foto** (para reconocer la
marca en la tienda) y un **supermercado**, y la lista se agrupa por tienda o por
categoría.

Todo lo demás es opcional: se puede usar escribiendo solo el nombre.

- **Precio orientativo** por artículo, con totales por tienda. La app recuerda
  el último precio de cada producto, así que solo se escribe una vez.
- **Notificaciones que no molestan**: por defecto no avisa de nada; hay una
  campana junto al campo de añadir y solo avisa cuando la enciendes.
- **Reordenar arrastrando**, y al soltar en otro grupo se cambia de tienda o
  de categoría.
- **Categorías como las tiendas**: se crean una vez en Ajustes (o con el «+» de
  la ficha) y luego se eligen de una lista.
- **Precios desde tickets**: Claude lee la foto del ticket y la app pega los
  precios en la lista, con revisión antes de guardar.
- **Deshacer**: tachar, destachar, borrar o «Borrar los comprados» se pueden
  deshacer durante unos segundos.
- **Repaso**: toda la lista como fichas compactas por categoría, para ver de
  un vistazo qué hace falta (útil si la usas como despensa).
- **Modo tienda**: dentro del súper, solo lo de esa tienda, grande y por
  pasillos, sin que se apague la pantalla.
- **Varias tiendas por artículo**: «leche, en Mercadona o en Seiyu». Sale en
  cada una al agrupar por tienda y se marca una sola vez.
- **Lo de siempre**: lo que habéis comprado otras veces se sugiere al escribir
  (con su foto, tienda, categoría y cantidad) y se puede añadir en bloque desde
  ⭐, sin rellenar nada otra vez.
- **Cambios en bloque**: «Seleccionar», marcas varios artículos y les pones la
  misma categoría o el mismo supermercado de una vez.

## Stack

| Pieza | Qué es |
|---|---|
| Next.js 16 (App Router) + TypeScript + Tailwind 4 | app |
| `@opennextjs/cloudflare` | adaptador para desplegar Next en Workers |
| Cloudflare D1 (SQLite) | base de datos |
| Cloudflare R2 | fotos |
| Cloudflare Workers | hosting |

Sin Supabase y sin dependencias de pago. Las fotos se redimensionan y comprimen
**en el navegador** antes de subirlas (1600 px, ~200 KB por foto), así que caben
decenas de miles dentro del tramo gratuito.

## Idiomas

- Diccionario único en `lib/i18n.ts` (`es`, `ja` y `en`); no hay literales sueltos en
  los componentes, y la API devuelve **códigos** de error (`bad_credentials`,
  `email_taken`…) que el cliente traduce.
- El idioma se elige solo: el servidor lee el `Accept-Language` del navegador
  (`lib/lang.ts`) y ya pinta la primera página en el idioma correcto, sin
  parpadeo. Tu pareja abre el enlace desde un móvil en japonés y lo ve en
  japonés, sin tocar nada. Después queda fijado en la cookie `idioma`, que pone
  el cliente en el primer render.
- Se puede cambiar a mano en **Ajustes → Idioma** y en la pantalla de login. Es
  una preferencia por persona/dispositivo, no de la lista: tú en español y ella
  en japonés sobre los mismos datos. Si el navegador no está en ninguno de los
  tres, sale en español.
- Añadir otro idioma = añadir un diccionario más en `lib/i18n.ts` (TypeScript se
  queja si falta alguna cadena) y sus etiquetas en `S` de `e2e.mjs`.

## Estructura

```
app/
  page.tsx                 lista (server: comprueba sesión y precarga datos)
  login/page.tsx           entrar / crear lista / unirse
  api/
    auth/{register,login,logout}
    snapshot                 estado completo (lo que refresca el polling)
    items, items/[id]        CRUD de artículos
    stores, stores/[id]      supermercados
    categories, categories/[id]  categorías (renombrar/borrar arrastra a sus artículos)
    items/bulk               PATCH categoría/tienda de varios artículos a la vez
    items/order              PATCH nuevo orden tras arrastrar
    photos                   POST subir a R2
    photos/[...key]          GET servir desde R2 (comprobando el hogar)
    prices                   GET precio recordado de un producto
    push, push/test          suscripción a notificaciones y prueba
    household                PATCH ajustes del hogar (moneda)
components/
  ListView.tsx             la lista, agrupación, optimistic updates
  ItemSheet.tsx            editor de artículo (foto, súper, campos opcionales)
  MenuSheet.tsx            idioma, moneda, notificaciones, tiendas, invitación
  PushSettings.tsx         alta/baja de notificaciones en este dispositivo
  PhotoViewer.tsx          foto a pantalla completa con zoom
  I18n.tsx                 contexto de idioma + selector
lib/
  i18n.ts                  diccionario es/ja/en
  auth.ts                  PBKDF2 + sesiones en cookie
  db.ts, queries.ts, image.ts, api.ts, types.ts
  lang.ts                  idioma de la petición (cookie o Accept-Language)
  money.ts                 formato y parseo de precios (¥ / €)
  push.ts                  VAPID + cifrado aes128gcm para Web Push
  notify.ts                a quién avisar y en qué idioma
  outbox.ts                cola de cambios y copia local (uso sin conexión)
  photos.ts                limpieza de fotos en R2
  names.ts                 comparar nombres sin mayúsculas (con tildes)
public/sw.js               service worker (notificaciones y caché sin conexión)
scripts/vapid.mjs          genera las claves VAPID
scripts/push-selftest.mjs  prueba real del cifrado de Web Push
migrations/
  0001_init.sql
  0002_precio_y_avisos.sql
  0003_aviso_por_articulo.sql
  0004_categorias.sql
```

## Fotos

En la ficha hay dos botones, **Cámara** y **Álbum**: el primero abre la cámara
directamente (`capture="environment"`) y el segundo deja elegir una foto de la
galería. Tocar la foto la abre a pantalla completa en `PhotoViewer.tsx`, igual
que tocar la miniatura de una fila de la lista (que así no marca el artículo).
En el visor se amplía pellizcando o con doble toque, se arrastra para moverse
por la foto ampliada, y se cierra deslizando hacia abajo, tocando fuera, con ✕
o con Escape.

### Limpieza de fotos en R2

Una foto se borra de R2 en cuanto ningún artículo la usa: al borrar el
artículo, al cambiarle o quitarle la foto, y al cerrar la ficha sin guardar una
foto recién subida. Además, «Borrar los comprados» barre las fotos del hogar que
no use ningún artículo y tengan más de un día (`lib/photos.ts`), lo que recoge
también las que quedaron sueltas antes de que existiera esto.

## Sin conexión

En el súper no siempre hay cobertura, así que la app funciona sin red:

- **Se abre sin conexión.** El service worker (`public/sw.js`) guarda la página,
  el código (`/_next/static`) y las fotos que ya se han visto. La página se pide
  primero a la red y, si no hay, sale la última copia.
- **La lista está en el móvil.** Cada cambio se guarda también en
  `localStorage`; al abrir sin red se enseña esa copia, que es más reciente que
  la página guardada.
- **Los cambios esperan en una cola** (`lib/outbox.ts`): marcar, añadir,
  editar, borrar, cambios en bloque, tiendas, categorías… La pantalla cambia al
  momento y la cola los manda en orden en cuanto vuelve la red. Arriba aparece
  un aviso con cuántos quedan por enviar.
- **Reintentar es seguro.** Lo nuevo (artículos, tiendas, categorías) lleva un
  id generado en el móvil, así que mandarlo dos veces no lo duplica, y marcar
  con «mantener pulsado» manda el estado final en vez de «alternar». Si al
  volver resulta que la otra persona creó una tienda con el mismo nombre, se usa
  la suya y la cola corrige los cambios que apuntaban a la provisional.
- **Mientras haya cambios en cola, no se refresca** desde el servidor (lo de
  allí está desfasado respecto a la pantalla). En cuanto se vacía, se trae lo
  que haya cambiado la otra persona.
- **Lo que no funciona sin red:** subir fotos (los botones se desactivan) y la
  sugerencia de precio recordado. Los avisos a la otra persona se mandan al
  volver la conexión.
- Si los dos cambiáis lo mismo sin conexión, gana el último que se sincroniza.
- La ficha de un artículo manda **solo los campos que cambiaste**, y «Borrar
  los comprados» manda los ids que veías: si la cola sale tarde, no pisa ni
  borra lo que la otra persona haya hecho mientras.
- Si la **sesión caduca**, la app lleva a «Entrar»; la cola se queda en el
  móvil y sale sola después del login.
- Al **cerrar sesión** se borran la copia local, la cola y la caché, y se da de
  baja este navegador de las notificaciones. Si quedan cambios sin enviar, la
  app avisa antes.

## Precio orientativo

Es un campo opcional más, escondido tras «+ Precio, cantidad, categoría y nota».
Cuando algún artículo tiene precio aparecen los totales: uno por grupo en su
cabecera y el de toda la compra junto al contador de arriba. Solo suma lo
**pendiente**, así que baja según vas marcando.

Para que no haya que teclear precios cada semana, la tabla `price_memory` guarda
el último precio de cada producto en cada tienda (`name_key` = el nombre en
minúsculas). Al añadir un artículo que ya compraste, el precio viene puesto; en
el editor, si el campo está vacío, sale un botón con el precio recordado.

Es una estimación tuya, no un gasto real: no lleva a ninguna contabilidad ni se
guarda ningún histórico de compras.

La moneda es del hogar y se cambia en **Ajustes → Moneda** (¥ sin decimales, €
con dos). Los precios se guardan siempre como enteros en la unidad menor
(yenes, o céntimos) para no arrastrar errores de coma flotante.

## Notificaciones

El comportamiento es al revés de lo habitual: **por defecto no se notifica
nada**. Junto al campo de añadir hay una campana apagada; si la enciendes, el
siguiente artículo que añadas manda un aviso a la otra persona, y la campana se
apaga sola. Nunca te llega un aviso de algo que has añadido tú.

Cada persona activa las notificaciones por dispositivo en **Ajustes →
Notificaciones**, donde también hay un botón para mandarse una de prueba.

Web Push va implementado a mano en `lib/push.ts` (VAPID + cifrado `aes128gcm`
con WebCrypto), porque las librerías de siempre asumen Node y no corren en
Workers. `scripts/push-selftest.mjs` monta una suscripción falsa, deja que el
código la cifre y la descifra desde el otro lado, además de verificar la firma
del JWT:

```bash
node scripts/push-selftest.mjs
```

**Configuración** (una vez):

```bash
node scripts/vapid.mjs                    # genera el par de claves
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler secret put VAPID_SUBJECT     # mailto:tu@email
```

**Código de alta** (obligatorio para crear listas nuevas; quien se une a una
lista existente solo necesita el código de invitación de esa lista):

```bash
npx wrangler secret put SIGNUP_CODE
```

Sin este secret nadie puede crear listas nuevas (las que ya existen siguen
funcionando). En local, `SIGNUP_CODE=e2e-signup` en `.dev.vars`, que es lo que
usa `e2e.mjs`.

Las mismas tres líneas de VAPID en un fichero `.dev.vars` para probarlo en local. Si no
están configuradas, la app funciona igual y la sección de notificaciones dice
que están apagadas.

> **iPhone:** Safari solo permite notificaciones web si la app está **añadida a
> la pantalla de inicio** (Compartir → Añadir a pantalla de inicio). Abierta
> como una pestaña normal no llega nada. En Android funciona sin más.

## Reordenar arrastrando

El tirador `⠿` de cada fila. Mientras arrastras, la lista no se mueve: sigue una
copia flotante al dedo y una línea marca dónde va a caer, así que las medidas
tomadas al empezar siguen siendo válidas y no hay saltos.

Al soltar se renumera todo y se guarda en una sola llamada (`PATCH
/api/items/order`, un `db.batch`). Con la vista agrupada por supermercado,
soltar en otro grupo **le cambia la tienda** — es la forma rápida de clasificar
sin abrir la ficha. Con la vista por categoría pasa lo mismo con la categoría.
Como un artículo puede estar en varias tiendas, soltarlo en otra **le añade**
esa tienda (sigue en las que tenía); soltarlo en «Sin supermercado» se las
quita todas. Para quitarle solo una, desde la ficha.
Los grupos vacíos se pintan en gris justo para poder soltar ahí.

## Precios desde tickets

Sin API ni coste: la foto la lee Claude en una conversación, y la app solo
recibe el texto ya limpio. En **Ajustes → Precios desde tickets**:

- **Copiar mi lista** copia los nombres de la lista y del histórico, uno por
  línea, para pasárselos a Claude junto con las fotos: así devuelve los nombres
  tal y como están en la lista.
- **Pegar precios** recibe ese texto, con este formato (`lib/receipt.ts`):

  ```
  🧾 西友 2026-11-14
  牛乳 238
  卵 268円
  ```

  Una línea por artículo con el precio al final (precio final, con impuestos y
  descuentos ya aplicados). La primera línea, opcional, dice la tienda y la
  fecha. Las líneas sin precio se ignoran y se enseñan aparte.
- **Revisión**: cada línea sale emparejada con el artículo del mismo nombre o,
  si no hay, con el que contiene al otro («牛乳» ↔ «低脂肪牛乳»). Se puede cambiar
  el artículo, corregir el precio o desmarcar la línea. Nada se guarda hasta
  pulsar «Guardar».
- Al guardar, si se reconoce la tienda del ticket, el precio queda recordado
  **para esa tienda** (`price_store_id` en el PATCH), no para la principal del
  artículo. Se puede deshacer como cualquier cambio.
- Las líneas que no están en la lista se pueden **añadir ya compradas** («+
  Añadir a la lista (ya comprado)»): entran tachadas, con su precio y la tienda
  del ticket, y pasan al histórico de frecuentes.

### Historial de precios

Cada precio que se apunta (a mano en la ficha o desde un ticket) se guarda en
`price_history` (migración 0008) en vez de pisar el anterior, por nombre de
artículo y con lo que ponía el ticket (`price_label`), la tienda y la fecha.

- Con **dos o más** precios, la fila enseña la **mediana de las últimas 10
  compras**, marcada con «≈»; los totales también la usan. Pensado para
  artículos genéricos como «肉»: un día es 豚こま a 868 y otro もも a 1.382, y lo
  útil es saber qué se suele pagar.
- En la ficha, bajo el precio, se ve el resumen («Suele costar ≈868, entre 498
  y 1.382») y cada compra con su etiqueta, tienda y fecha.
- Corregir un precio enseguida (mismo artículo, etiqueta y tienda, menos de 10
  minutos) cambia esa entrada en vez de añadir otra. Renombrar el artículo se
  lleva su historial.
- En un ticket se pueden asignar varias líneas al mismo artículo (las dos
  carnes a «肉»): se guardan todas en el historial.

## Deshacer y repaso

**Deshacer.** Al tachar o destachar (también con «mantener pulsado»), al borrar
un artículo o al usar «Borrar los comprados», sale abajo un aviso con
«Deshacer» durante 5 segundos. Tachar se deshace volviendo al estado anterior.
Los borrados, en cambio, **no se mandan al servidor hasta que caduca el
aviso**: deshacer es simplemente no mandarlos, así que no hay nada que recrear
(ni fotos que perder). Si se cierra o se esconde la app antes, el borrado sale
en ese momento; y como pasa por la cola, aunque no llegue a enviarse se queda
guardado y sale al volver a abrirla.

**Repaso.** Para quien usa la lista como despensa (tachado = lo tengo,
destachado = hace falta): todo como fichas compactas, por categorías en el orden
de Ajustes. Lo que hace falta sale iluminado; tocar una ficha la alterna, con
su deshacer. Caben muchas más cosas por pantalla que en la lista normal.

## Modo tienda

«🛒 En la tienda» (en la fila de filtros) pregunta en qué tienda estás y cambia
la lista:

- Solo sale lo **pendiente de esa tienda** y lo que **no tiene tienda** (puede
  estar ahí). Lo que es solo de otras tiendas no aparece.
- Agrupado **por categorías, en el orden de Ajustes**: si ordenas las categorías
  como los pasillos del súper, la lista va en el orden en que los recorres.
- Filas más altas, sin el tirador de arrastrar. Lo que marcas baja a **«En el
  carro»**, tachado; se puede desmarcar.
- Arriba, cuánto queda y el total aproximado de lo que queda.
- La pantalla **no se apaga** mientras estás en modo tienda (Wake Lock, en los
  navegadores que lo permiten).
- Se recuerda en el móvil: si cierras la app en mitad de la compra, al abrirla
  sigues en la tienda.
- **Al salir**, si quedan cosas sin coger (lo típico: no las tenían), pregunta
  qué hacer: pasarlas a otra tienda, quitarles esta, o dejarlas como están.

## Varias tiendas por artículo

En la ficha, las tiendas son botones que se encienden y apagan: se pueden elegir
varias. Se guardan en `items.store_ids` (lista JSON, migración 0007; la columna
`store_id` de antes queda vacía y sin uso). La primera elegida es la principal:
con ella se recuerda y se sugiere el precio.

- **Agrupado por tienda**, el artículo sale en cada una, con «también en …»
  debajo. Es un solo artículo: marcarlo en una lo tacha en todas.
- **Totales**: el de arriba lo cuenta una vez; el de cada tienda lo incluye,
  porque es lo que costaría comprarlo allí.
- **«Poner súper…»** en el modo selección deja esa como única tienda.
- **Borrar una tienda** la quita de las listas de artículos y del histórico.
- El servidor sigue aceptando `store_id` (una sola) de clientes o colas
  guardadas de antes de este cambio.

## Lo de siempre (frecuentes)

Al marcar un artículo como comprado se guarda en la tabla `products` (migración
0006), uno por nombre, con su foto, tienda, categoría y cantidad, y cuántas veces
se ha comprado (marcar y desmarcar seguido no cuenta dos veces). Ese histórico
sobrevive a «Borrar los comprados», y su foto con él: R2 no la borra mientras
algún producto la use.

- **Al escribir** en «Añadir artículo…» salen los que encajan (primero los que
  empiezan igual, luego los más comprados), sin repetir lo que ya está pendiente.
  Un toque y se añade con todo puesto. Escribir el nombre exacto y pulsar Enter
  hace lo mismo.
- **⭐ Lo de siempre** abre la lista entera, lo más comprado primero: se marcan
  varios y se añaden de golpe. Lo que ya está pendiente sale apagado. La ✕ de cada
  fila lo quita del histórico (deja de sugerirse).
- El precio no se copia del histórico: lo pone el servidor desde `price_memory`,
  que ya prefería el de la tienda del artículo.
- Va en el snapshot, así que las sugerencias funcionan también sin conexión.

## Categorías y cambios en bloque

Las categorías funcionan como los supermercados: una lista del hogar, con orden
manual, que se gestiona en **Ajustes → Categorías** y se elige en la ficha del
artículo (el «+» de al lado crea una nueva sin salir). El orden de esa lista es
el orden de los grupos al agrupar por categoría.

Los artículos guardan el **nombre** de la categoría en `items.category`, no un
id, así que la migración `0004_categorias.sql` no toca datos: crea la tabla
`categories` a partir de las categorías que ya estaban escritas (fusionando
mayúsculas/minúsculas). Renombrar una categoría la renombra en sus artículos, y
borrarla los deja sin categoría. Renombrarla como otra que ya existe las **junta**
(previa confirmación). Los nombres se comparan sin distinguir mayúsculas,
también con tildes («Ácido» = «ácido»), en `lib/names.ts`.

Para no ir artículo por artículo, el botón **Seleccionar** de la barra de filtros
cambia el toque de las filas: en vez de tachar, marca. Tocar el título de un
grupo lo marca entero. Abajo aparece una barra con dos desplegables, «Poner
categoría…» y «Poner súper…», que se aplican a todos los marcados en una sola
llamada (`PATCH /api/items/bulk`). También se puede crear una categoría o tienda
nueva desde ahí mismo. «Listo» sale del modo selección.

### Modelo de datos

`households` (una casa = una lista, con su moneda) → `users` → `sessions` y
`push_subscriptions`, y `stores` + `categories` + `items` + `price_memory` colgando del hogar. Compartir la lista = registrarse con el **código de
invitación** de la casa (Ajustes → Compartir).

Todos los campos opcionales de un artículo (`qty`, `category`, `note`,
`store_id`, `photo_key`, `price`) son `NULL` por defecto; el editor los esconde hasta que
pulsas «+ Cantidad, categoría y nota».

### Intentos de entrar

`lib/ratelimit.ts` cuenta los **fallos** (tabla `auth_failures`, migración
0005): tras 10 contraseñas mal en una cuenta o 30 desde la misma IP en 15
minutos, el login responde 429 hasta que pase ese rato; igual con 20 códigos
de invitación inválidos por IP. Entrar bien borra los fallos de esa cuenta.
Quien conozca tu email podría bloquearte la cuenta 15 minutos a propósito; para
una lista de la compra es un precio razonable.

Las sesiones caducadas se borran de la base cada vez que alguien inicia sesión.

### Seguridad de las fotos

La clave en R2 es `lista-compra/{household_id}/{uuid}.jpg` y la ruta que las
sirve comprueba que el prefijo coincide con el hogar de la sesión, así que una
casa no puede leer las fotos de otra. Verificado en `e2e.mjs`. Al subir, el
tipo se comprueba por los primeros bytes (JPEG, PNG o WebP), no por lo que
diga el navegador, y se sirven con `X-Content-Type-Options: nosniff`. Un
artículo solo puede apuntar a fotos y tiendas de su propio hogar.

## Desplegar (ya tienes cuenta y otro proyecto en Cloudflare)

Como ya tienes Cloudflare en marcha, lo único que importa es **no chocar con lo
que ya hay**. Comprueba primero contra qué cuenta vas a trabajar y qué nombres
están ocupados:

```bash
npm install
npx wrangler whoami                 # ¿la sesión correcta? si no: npx wrangler login
npx wrangler d1 list
npx wrangler r2 bucket list
npx wrangler deployments list       # workers ya desplegados
```

**Si tienes más de una cuenta**, wrangler pregunta en cada comando. Para evitarlo,
crea un `.dev.vars` o exporta la variable antes de nada:

```bash
export CLOUDFLARE_ACCOUNT_ID=<el id de la cuenta que quieras>
```

Tres nombres en `wrangler.jsonc` tienen que ser únicos dentro de tu cuenta. Si
alguno choca con tu proyecto anterior, cámbialos aquí y en los scripts `db:*` de
`package.json`:

| En `wrangler.jsonc` | Valor por defecto | Choca si… |
|---|---|---|
| `name` | `lista-compra` | ya tienes un Worker así (te sobreescribiría el despliegue) |
| `d1_databases[0].database_name` | `lista-compra` | ya tienes una D1 con ese nombre |
| `r2_buckets[0].bucket_name` | `lista-compra-fotos` | ya tienes ese bucket |

Luego:

```bash
# 1) base de datos
npx wrangler d1 create lista-compra
#    pega el database_id que imprime en wrangler.jsonc (sustituye PON_AQUI_EL_DATABASE_ID)

# 2) bucket de fotos
npx wrangler r2 bucket create lista-compra-fotos

# 3) migraciones en remoto (hay que repetirlo cada vez que haya una nueva)
npm run db:remote

# 4) desplegar
npm run deploy
```

Te queda en `https://lista-compra.<tu-subdominio>.workers.dev`. Para ponerle
dominio propio: panel de Cloudflare → Workers & Pages → `lista-compra` →
Settings → Domains & Routes → Add custom domain.

### Notas por venir de un proyecto previo

- **R2 ya activado.** Si tu proyecto anterior ya usa R2, no te va a pedir tarjeta
  otra vez. Si nunca lo has activado, hacerlo pide un método de pago aunque no
  pases del tramo gratuito; en ese caso se puede cambiar el binding `PHOTOS` por
  un KV namespace (1 GB gratis, sin tarjeta) tocando solo
  `app/api/photos/route.ts` y `app/api/photos/[...key]/route.ts`.
- **Reutilizar un bucket que ya tengas.** Todas las claves van bajo el prefijo
  `lista-compra/` (constante `PHOTO_PREFIX` en `lib/db.ts`), así que puedes poner
  el nombre de un bucket existente en `wrangler.jsonc` sin mezclarte con lo que
  ya guardas ahí.
- **Los límites del plan gratis son de cuenta, no de proyecto.** Los 100 000
  requests/día de Workers se reparten entre todos tus Workers. Para dos personas
  y una lista de la compra es irrelevante, pero tenlo en cuenta si el otro
  proyecto tiene tráfico.
- **La D1 es independiente.** No comparte nada con la base del otro proyecto.
- **`compatibility_date`** está en `2026-08-01`. Si tu otro proyecto usa otra, no
  pasa nada: es por Worker.

## Despliegue automático

`.github/workflows/deploy.yml` tiene dos pasos:

- **test**, en cada push a cualquier rama y en cada PR: tipos, lint, la prueba
  de cifrado de Web Push y el **e2e completo** con Playwright contra el bundle
  real de Workers en local (D1 y R2 simulados, con claves VAPID de usar y tirar).
  Corre dentro de la imagen oficial de Playwright (misma versión que el
  lockfile), que ya trae el navegador. Si falla, deja las capturas y el log del
  servidor como artefacto del run.
- **deploy**, solo en `main` y **solo si test ha pasado**: aplica las
  migraciones de D1 pendientes y despliega. También se puede lanzar a mano desde
  **Actions → Deploy → Run workflow**.

El deploy necesita en **Settings → Secrets and variables → Actions** del repo:

| Nombre | Tipo | Qué es |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | secret | token de Cloudflare con permiso de edición en Workers Scripts, D1 y R2 |
| `CLOUDFLARE_ACCOUNT_ID` | secret o variable | id de la cuenta (sale en `npx wrangler whoami`) |

## Desarrollo local

```bash
npm run db:local     # aplica migraciones a la D1 local
npm run dev          # next dev con los bindings de Cloudflare
npm run lint         # ESLint (config plana de eslint-config-next)
npx tsc --noEmit     # tipos
```

Para probar el bundle real de Workers antes de desplegar:

```bash
npm run preview      # build de OpenNext + wrangler dev en :8787
```

En local (y en CI) se arranca sin Workers AI (`npm run preview:local` genera
`wrangler.local.jsonc` sin ese binding): la IA no tiene versión local y pediría
credenciales de Cloudflare. Leer tickets con IA solo funciona desplegado.

### Leer tickets con IA

En «Pegar precios», quien creó la casa ve «📷 Leer ticket con IA»: la foto va
a Workers AI (`lib/receiptAi.ts`, varios modelos con visión por si alguno se
retira), el modelo solo transcribe las líneas y el servidor hace las cuentas
(impuesto, descuentos, precio por unidad) y devuelve el mismo texto que se
pega a mano. Tope de 15 lecturas al día por persona (`ai_usage`), muy por
debajo de la cuota gratuita diaria de Workers AI; en el plan gratuito de
Workers, pasada esa cuota las llamadas fallan sin coste.

## Tests end-to-end

`e2e.mjs` recorre con Playwright el flujo completo **en los tres idiomas** (unos
45 pasos en cada uno): detección de idioma por `Accept-Language`, registro, alta de
artículos, marcar comprado, supermercados y categorías, subida y servido de la
foto desde R2 (y su limpieza), visor de fotos, precio y totales, precio recordado
al volver a añadir, cambio de moneda, arrastrar entre grupos, cambios en bloque,
la campana (que por defecto no avisa y se apaga sola), la API de push,
agrupaciones, cambio de idioma en caliente, código de invitación, aislamiento
entre casas, sesión caducada, errores de la API traducidos y **uso sin
conexión** (cortando la red al navegador y recargando).

El paso «API de push disponible» falla si no hay claves VAPID en `.dev.vars`;
es lo esperado sin ellas.

```bash
npm i -D playwright
npm run preview &     # deja el servidor en :8787
node e2e.mjs
node scripts/push-selftest.mjs
```

## Si algo peta

**`error TS2353: 'eslint' does not exist in type 'NextConfig'`** — Next 16 quitó
esa clave. Ya no está en `next.config.ts`; si reaparece al copiar un config
viejo, bórrala.

**`The "middleware" file convention is deprecated`** — en Next 16 el fichero se
llamaría `proxy.ts` y correría en runtime **Node**, que en Workers sigue siendo
experimental. Por eso aquí no hay ninguno: la detección de idioma vive en
`lib/lang.ts` (servidor) y la cookie la fija `components/I18n.tsx` (cliente).

**Bindings duplicados en `wrangler.jsonc`** — `wrangler d1 create` y
`wrangler r2 bucket create` imprimen un snippet para pegar. Si lo pegas encima
del que ya viene, acabas con dos entradas para la misma base y el mismo bucket
(la segunda con `"remote": true`, que haría que dev fuese contra remoto). Debe
haber **una sola** entrada en `d1_databases` y una en `r2_buckets`, con bindings
`DB` y `PHOTOS`.

**Windows** — OpenNext avisa de que no está pensado para Windows. En la práctica
compila, pero si te da fallos raros en el bundling, WSL va sobre seguro.

## Ideas para después

- Reconocer la marca desde la foto (OCR o Workers AI) en vez de solo mirarla.
- Listas recurrentes: marcar productos «de siempre» y rellenar la lista de golpe.
- Historial de compras y export, si algún día quieres enlazarlo con el kakeibo.
