# Checklist: salida a producción en politicaobrera.com

Estado al escribir esto (2026-12-01): el sitio público (`politicaobrera-reloaded`)
despliega hoy al proyecto Firebase de prueba `politicaobrerareloadedtest`
(`politicaobrerareloadedtest.web.app` / `.firebaseapp.com`). El dominio real
`politicaobrera.com` todavía sirve el sitio legacy. Este documento junta los pasos
para que el próximo deploy desde `content-admin` reemplace el legacy por el sitio
nuevo en ese dominio.

**Alcance de este cambio, aclarado (2026-12-01):** el VPS donde corren
`content-admin` (CMS) y `content-server` (API) **no se toca** — quedan en el mismo
lugar, con los mismos dominios propios y la misma config de HTTPS que ya tienen
hoy (`strapo.politicaobrera.com` / `api.politicaobrera.com`, ver
`content-server/TODO.md` punto 2). Lo único que cambia es **a qué proyecto de
Firebase deploya el sitio público**, y el dominio `politicaobrera.com` ya está
apuntado a ese proyecto Firebase de destino (no hay que tocar DNS el día del
deploy). Ver también `docs/go-live-seo-images-review.md` para la comparación de
SEO/imágenes/bots entre el sitio legacy y el nuevo antes de este deploy.

Repos involucrados: `content-admin` (este), `politicaobrera-reloaded` (sitio
público / Gatsby), `content-server` (API backend).

No hay otro documento que ya junte todo esto de punta a punta — lo más parecido es
`politicaobrera-reloaded/docs/robots-txt-production-checklist.md` (pasos 1-6 de
`robots.txt`/`siteUrl`/`SITE_URL` abajo son ese documento, reproducidos acá para
tener todo en un solo lugar) y los TODOs sueltos en `TODO.md` de cada repo.

## 0. Antes de nada: limpiar datos de prueba

El content-server actual tiene notas/datos creados durante las pruebas (vos y otra
gente). Decidir y borrar/archivar antes de que ese contenido pueda llegar a verse
público o a quedar indexado.

## 1. Firebase: cambiar el proyecto destino del deploy

**Archivo:** `politicaobrera-reloaded/.firebaserc`

```json
{
  "projects": {
    "default": "politicaobrerareloadedtest"
  }
}
```

Cambiar `"default"` al project ID real de Firebase donde corre hoy el sitio legacy
(el que tiene conectado el dominio `politicaobrera.com`). Este archivo es lo único
que decide a qué proyecto apunta `firebase deploy --only hosting` en el workflow —
no hay nada de esto en el YAML del workflow.

**Secret `FIREBASE_TOKEN`** (GitHub → repo `politicaobrera-reloaded` → Settings →
Secrets and variables → Actions): verificar que la cuenta con la que se generó ese
token (`firebase login:ci`) tenga permiso de Hosting Admin sobre el proyecto
*legacy*, no solo sobre el de test. Si no, generar un token nuevo autenticado con
una cuenta que tenga acceso y reemplazar el secret.

**No hace falta tocar DNS**: confirmado — el dominio `politicaobrera.com` ya está
apuntado al proyecto Firebase de destino. Al redirigir `.firebaserc` a ese proyecto
y correr el deploy, el dominio empieza a servir el build nuevo automáticamente, sin
pasos de DNS adicionales el día del cambio.

`firebase.json` (hosting config) no tiene nada hardcodeado específico del proyecto
de test — no necesita cambios.

## 2. `robots.txt` — habilitar indexación

**Archivo:** `politicaobrera-reloaded/robots.txt`

Hoy bloquea todo a propósito (`Disallow: /`) para que Google no indexe la URL de
test. Reemplazar por:

```
User-agent: *
Allow: /
Disallow: /preview-nota
Disallow: /preview-portada

Sitemap: https://politicaobrera.com/sitemap-index.xml
Sitemap: https://politicaobrera.com/news-sitemap.xml
```

`gatsby-plugin-sitemap` genera `sitemap-index.xml` por default (no `sitemap.xml`) —
confirmar el nombre real generado en el build antes de pegarlo.

Pendiente de decisión editorial (no bloqueante para salir a producción, se puede
hacer después): si tratar distinto a crawlers de entrenamiento de IA (`GPTBot`,
`ClaudeBot`, `Google-Extended`, `CCBot`, `PerplexityBot`, etc.) del resto de
buscadores. Ver detalle en `robots-txt-production-checklist.md` punto 4.

## 3. `gatsby-config.ts` — actualizar `siteUrl`

Dos lugares, ya marcados con comentarios `TODO` en el archivo:

```ts
siteMetadata: {
  siteUrl: `https://politicaobrera.com`  // antes: politicaobrerareloadedtest.web.app
},
// ...
resolveSiteUrl: () => "https://politicaobrera.com",  // antes: politicaobrerareloadedtest.web.app
```

## 4. `gatsby-node.js` — actualizar `SITE_URL`

Mismo valor, usado por `writeNewsSitemap()`. Está duplicado porque no se puede
importar `gatsby-config.ts` (TypeScript) desde `gatsby-node.js` (CommonJS) —
buscar `SITE_URL` cerca del inicio del archivo.

## 5. Variables de entorno / secrets que referencian URLs — revisar las 3

Estas son env vars, no están hardcodeadas en código, pero hay que confirmar que
cada una apunte a donde corresponde el día del deploy:

| Variable | Dónde vive | Para qué sirve | A qué debe apuntar |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `content-admin` (`.env.local` / env del servidor) | Preview de nota/portada (iframe en el CMS) y link "copiar URL" en la tabla de artículos | `https://politicaobrera.com` |
| `GATSBY_ADMIN_URL` | GitHub secret del repo `politicaobrera-reloaded` (usado en el build de `deploy.yml`) | El sitio público valida con esto el `origin` de los mensajes `postMessage` que le llegan del CMS en `/preview-nota` y `/preview-portada` | URL pública donde corre `content-admin` (ej. `https://strapo.politicaobrera.com`, ver `content-server/TODO.md` punto 2 — ya migrado de IP a dominio) |
| `API_URL` / `CONTENT_SERVER_URL` | secret del workflow de Gatsby / env de `content-admin` respectivamente | Ambos apuntan al mismo backend (`content-server`) | Sin cambios si el backend no se mueve — ya están en su URL definitiva (`api.politicaobrera.com` según `content-server/TODO.md`) |

Si `NEXT_PUBLIC_SITE_URL` o `GATSBY_ADMIN_URL` quedan mal, las previews del CMS
dejan de funcionar silenciosamente (el iframe no carga / el handshake de
`postMessage` se descarta por origin mismatch) — no rompe el deploy del sitio en
sí, pero sí la función de preview dentro del CMS.

`content-server` no necesita cambios para esto: CORS está abierto
(`cors({credentials: true})` sin whitelist de origin en `src/index.ts`), así que el
cambio de dominio del CMS o del sitio público no lo afecta.

## 6. Pushear y deployar

Una vez hechos los cambios de 1-5 en `politicaobrera-reloaded` (commit + push a la
rama que usa el workflow): el workflow (`deploy.yml`) solo corre con
`workflow_dispatch`, no se dispara solo con el push. Para efectivamente deployar
hay que lanzarlo desde el botón Deploy del CMS (`content-admin` → `/deploy`, que
llama `throwDeployProcess` → dispara el workflow vía API de GitHub) como siempre.

No hace falta tocar nada del lado de `GITHUB_TOKEN`/`GITHUB_OWNER`/`GITHUB_REPO`/
`WORKFLOW` en `content-admin` — siguen apuntando al mismo repo/workflow de
`politicaobrera-reloaded`, solo cambió a qué proyecto Firebase deploya *ese*
workflow.

## 7. Después del primer deploy a producción

- **Search Console**: verificar propiedad de `politicaobrera.com` si no está ya, y
  reenviar/registrar manualmente el sitemap de noticias (`news-sitemap.xml`) —
  Google News no lo descubre solo por estar declarado en `robots.txt` (checklist
  punto 5 del doc original).
- **Redirects de URLs**: si la estructura de URLs de artículos del sitio nuevo no
  coincide 1:1 con la del legacy, evaluar si hace falta mapear redirects 301 —
  si no, pérdida real de posicionamiento en los resultados ya indexados.
- **Tag de verificación / GA**: confirmar que el sitio nuevo tenga el mismo ID de
  Analytics y/o la misma meta tag de verificación de Search Console que el legacy,
  para no perder continuidad de métricas ni la verificación de propiedad del sitio.
- **Rollback**: Firebase Hosting guarda release history con rollback de un click
  dentro del mismo proyecto — no hace falta backup manual aparte para poder volver
  atrás si algo sale mal con el primer deploy.
- **HTTPS / exposición del CMS**: ya resuelto según `content-server/TODO.md` punto
  2 (dominios propios + HTTPS vía Let's Encrypt para `content-admin` y la API, no
  es bloqueante para este deploy). No cambia nada de esto con el go-live del sitio
  público — el VPS de CMS/API se queda donde está.

## Ver también

`docs/go-live-seo-images-review.md` — comparación detallada de estructura SEO
(URLs, metadata, sitemaps) y manejo de imágenes entre el sitio legacy
(`politicaobrera`) y el nuevo (`politicaobrera-reloaded`), más impacto específico
en bots de indexación tradicionales vs. bots de IA. Incluye una lista de
inconsistencias a resolver antes de este deploy (dominios mezclados en distintos
archivos, `dateModified` faltante, sitemap de noticias no declarado, etc.).

## 8. Limpiar datos de prueba antes de ir a producción (reset desde snapshot)

Contexto (2026-12-01): la base de `content-server` tiene notas/datos creados
durante pruebas (el usuario y otra gente probando el CMS). Antes de que se creen
notas reales en el CMS por primera vez, hay que dejar la base limpia. El plan
elegido es restaurar el snapshot completo más reciente (vuelve la base entera a
ese punto, perdiendo todo lo posterior — las pruebas incluidas) y después correr
una migración nueva de notas sobre esa base ya limpia.

Scripts relevantes, todos en `content-server/maintenance-scripts/` /
`content-server/scripts/` (ver `maintenance-scripts/README.md` para el detalle
completo de cada uno):
- `backup_snapshot.sh` / `restore_snapshot.sh` — dump/restore completo de la base
  (TODAS las colecciones, incluida `users`).
- `restore_articles_snapshot.sh` + `scripts/restore-articles-from-snapshot.ts` —
  alternativa más fina: restaura solo artículos puntuales por `articleId` sin
  tocar el resto de la base (no es la elegida para este reset, pero queda como
  opción si en el futuro hace falta revertir notas puntuales sin perder todo).
- `purge_strapo.js` — alternativa más fina: borra solo lo creado como prueba
  (`source:"strapo"`) sin tocar nada migrado, y resincroniza el contador de
  `articleId`. Tampoco es la elegida para este reset (se prefirió el snapshot
  completo), pero es la herramienta correcta para la próxima vez que haya pruebas
  que limpiar sin querer perder contenido real creado después.

**Importante, ya resuelto**: `restore_articles_snapshot.sh` tuvo en el pasado un
bug real donde terminaba pisando la base REAL en vez de una temporal
(`mongorestore` de un `.bson.gz` suelto entra en "modo colección única", donde
`--nsFrom`/`--nsTo` se ignoran en silencio). Ya está arreglado forzando
`--db`/`--collection` como destino, con un chequeo `[debug]` de conteo antes de
aplicar. No afecta a `restore_snapshot.sh` (el que se va a usar acá), que nunca
tuvo ese problema — se menciona para que quede registrado el porqué del fix si se
vuelve a tocar ese script más fino en el futuro.

### Plan de pasos (en el servidor remoto, dentro de `content-server/`)

**Paso 1 — verificar usuarios ANTES de restaurar nada** (el snapshot completo
incluye `users`; si se cargó algún usuario nuevo después de la fecha del
snapshot, se pierde al restaurar):

```bash
# listar snapshots disponibles, ver fechas
ls -la backup/snapshots/

# usuarios actuales en la base real (no toca nada)
docker exec -i mongo mongosh \
  -u "$MONGO_ROOT_USERNAME" -p "$MONGO_ROOT_PASSWORD" \
  --authenticationDatabase admin "$MONGO_DB_NAME" --quiet \
  --eval 'db.users.find({}, {email:1, createdAt:1}).sort({createdAt:1}).toArray()'

# usuarios que tiene el snapshot candidato, sin restaurar nada todavía
# (bsondump solo lee e imprime el dump, no escribe a ninguna base)
docker exec mongo bsondump --gzip backup/snapshots/<CARPETA>/<MONGO_DB_NAME>/users.bson.gz
```

Comparar las dos listas. Si falta algún usuario en el snapshot, anotarlo — se
recrea a mano después del restore (más simple que mezclarlo con merges
selectivos).

**Paso 2 — restaurar el snapshot completo** (pide confirmación interactiva,
dropea y reemplaza TODAS las colecciones):

```bash
export $(grep -v '^#' .env | xargs)   # si las env vars no están ya exportadas
./maintenance-scripts/restore_snapshot.sh "<nombre-de-carpeta>"
```

**Paso 3 — recrear usuarios faltantes**, si el paso 1 detectó alguno.

**Paso 4 — confirmar que el índice de `articleId` quedó alineado**, antes de
arrancar la migración nueva (importante porque la migración necesita el
`articleId` bien correspondido con las notas):

```bash
docker exec -i mongo mongosh \
  -u "$MONGO_ROOT_USERNAME" -p "$MONGO_ROOT_PASSWORD" \
  --authenticationDatabase admin "$MONGO_DB_NAME" --quiet \
  --eval 'db.incrementals.findOne(); db.articles.find().sort({articleId:-1}).limit(1).toArray()'
```

El contador guardado en `incrementals` debería coincidir con el `articleId` más
alto real en `articles`. Si no coinciden (por ejemplo si el snapshot se sacó en
un momento en que el contador ya estaba desalineado), resolverlo antes de migrar,
no después.

**Paso 5 — correr la migración nueva** (ver `maintenance-scripts/README.md`,
sección `migrate_incremental.py` — detecta notas nuevas y modificadas vía `git
diff` contra el repo `politicaobrera` legacy; recordar regenerar
`generate-redirects-processed-files.js` antes, como siempre).
