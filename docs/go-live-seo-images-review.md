# SEO e imágenes: legacy vs. nuevo, antes del go-live

Comparación entre el sitio legacy (`D:\cloudeProjects\repos\politicaobrera\`,
Gatsby v2 + Markdown) y el nuevo (`D:\cloudeProjects\repos\politicaobrera-reloaded\`,
Gatsby + TypeScript + content-server como backend), para decidir qué falta ajustar
antes de que el nuevo sitio reemplace al legacy en `politicaobrera.com`. Ver
`docs/go-live-checklist.md` para los pasos operativos del deploy en sí (Firebase,
robots.txt, envs) — este documento es sobre contenido/estructura SEO, no sobre el
mecanismo de deploy.

## 1. Estructura de URLs

| | Legacy | Nuevo |
|---|---|---|
| Nota | `/{id}-{slug}` plano, sin prefijo de sección — **excepto** sección "revista": `/revista/{id}-{slug}` | `/{slug}` plano — **mismo caso especial**: sección "revista" vive en `/revista/{slug}` |
| Sección | `/seccion/{slug}` + paginado `/seccion/{slug}/{n}` | igual: `/seccion/{slug}`, paginado igual |
| Autor | `/autor/{slug}` + paginado | igual |
| Tag | `/tag/{slug}` + paginado | igual |
| Redirects históricos | Centenares de `createRedirect` hardcodeados en `gatsby-node.js` (~3200 líneas) mapeando URLs aún más viejas con prefijo de sección (`/internacionales/...`, `/mujer/...`) hacia la URL plana actual | Maneja redirect por **re-slugueo individual** (`oldSlug` → nuevo, `gatsby-node.js:611-612`), no hereda los redirects históricos del legacy |

**Conclusión: la estructura de URLs coincide razonablemente bien** (plana, mismo
caso especial de "revista").

**Corrección (2026-12-01): los redirects históricos SÍ están cubiertos**, circuito
completo confirmado en código:

1. `politicaobrera/generate-redirects-processed-files.js` lee el `.cache/redirects.json`
   que genera el propio build de Gatsby del sitio legacy (acumulado a partir de los
   ~3200 líneas de `createRedirect` hardcodeados en su `gatsby-node.js`), extrae el
   ID numérico de artículo de cada `toPath`, y agrupa todos los `fromPath` (URLs
   viejas) por ese ID en `grouped_redirects.json`.
2. Ese output alimenta el campo `redirects: [String]` del modelo de artículo en
   `content-server` (`src/models/article.model.ts:41`) durante la migración de
   contenido.
3. El sitio nuevo lee ese campo (`getPublicArticles` lo incluye en el `select`) y
   genera un `createRedirect` real por cada entrada en `gatsby-node.js:610-619`.

No hace falta portar nada a mano — es un pipeline ya armado y en uso. Lo único a
verificar es que se haya corrido sobre la tanda de contenido migrada más reciente
antes del deploy (mismo tipo de chequeo que para las variantes de imagen, ver
sección 4).

## 2. Metadata SEO por tipo de página

| | Legacy | Nuevo |
|---|---|---|
| Nota: title/description/canonical | Sí | Sí |
| Nota: Open Graph | Completo (incluye `article:author`, `article:tag`, `article:publisher`) | Completo pero más simple (sin `article:tag`, sin `og:image:width/height`) |
| Nota: Twitter Card | Sí, con `twitter:creator` | Sí, pero **sin `twitter:site`/`twitter:creator`** |
| Nota: JSON-LD | `NewsArticle` completo | `NewsArticle`, pero **sin `dateModified`** (ver detalle abajo) |
| Nota: `dateModified`/`article:modified_time` | No tiene tampoco (ninguno de los dos sitios lo tiene) | No tiene — pero existe `publishedAt` disponible en la query sin usar |
| Sección/Tag/Autor: JSON-LD | Sí (`CollectionPage`, `Person`) aunque mínimo | **No tiene** — ninguna de las 3 páginas de listado tiene JSON-LD |
| Sección/Tag/Autor: og:image | No (hereda el genérico) | No — ninguna tiene imagen social propia |
| Imagen en og:image width/height | Hardcodeado 300×300 (no refleja el archivo real) | No declara width/height en absoluto |

**El nuevo sitio es parejo con el legacy en notas individuales, con una regresión
menor** (falta `article:tag`, `twitter:creator`) **y una mejora real pendiente de
aprovechar** (`dateModified` — ya está el dato disponible, solo falta usarlo en el
Head). Las páginas de listado (sección/autor/tag) quedan por debajo del legacy en
structured data, aunque esto es una limitación menor comparado con el impacto de
una nota individual.

**Acción recomendada, antes o poco después del deploy**:
- Agregar `article:modified_time`/`dateModified` en `nota.tsx` usando el
  `publishedAt` (o el campo de actualización real si existe otro) que ya viene en
  la query.
- Agregar `twitter:site`/`twitter:creator` (cuenta de Twitter del medio) en
  `nota.tsx` y `SocialShareMeta.tsx`.
- Evaluar si vale la pena un JSON-LD mínimo (`CollectionPage`/`Person`) en
  sección/autor/tag — no es bloqueante.

## 3. robots.txt y sitemaps

**robots.txt** — el nuevo sitio hoy bloquea todo (`Disallow: /`) a propósito
porque corre en el dominio de prueba; el paso para habilitarlo ya está en
`go-live-checklist.md` punto 2. Dato nuevo de esta revisión: **ni el legacy ni el
plan actual para el nuevo declaran reglas separadas por tipo de bot** (todos los
bots, de indexación tradicional o de entrenamiento de IA, quedan bajo el mismo
`User-agent: *`). Es una decisión editorial pendiente, no un bug — ver sección 5.

**Sitemap general** — en ambos, generado por `gatsby-plugin-sitemap`. El legacy
usa la config default del plugin (casi sin excludes); el nuevo tiene excludes más
cuidados (previews, páginas paginadas) y además completa `lastmod` por artículo —
aunque usando `createdAt`, no una fecha de edición real, así que `lastmod` no
refleja ediciones posteriores a la publicación (mismo gap que el punto de
`dateModified` arriba).

**Sitemap de noticias (`news-sitemap.xml`)** — el legacy no tiene ninguno. El
nuevo sí lo genera (`writeNewsSitemap`, ventana de 48hs, cumple el límite de
Google News), pero **no está declarado en `robots.txt` ni en ningún lugar que
Google descubra automáticamente** — solo se linkea desde `llms.txt`, que un
crawler de noticias no necesariamente lee. Confirma lo que ya decía
`robots-txt-production-checklist.md` punto 5: hay que sumarlo a `robots.txt` (ya
está en el bloque propuesto en `go-live-checklist.md`) y además registrarlo a mano
en Search Console.

## 4. Las 3 variantes de imagen — auditoría completa

### Cómo se generan hoy (origen: `content-admin`)

Confirmado en `app/hooks/image/useMainImage.ts`:

| Variante | Tamaño máx. | Formato | Ruta en storage | Uso previsto |
|---|---|---|---|---|
| Principal (desktop) | 800px | WebP | `/imagenes/{fileName}.webp` | Imagen de cuerpo de nota en desktop |
| SEO | 1200px | **JPEG** | `/imagenes/seo/{fileName}.jpg` | `og:image`/`twitter:image`/JSON-LD |
| Mobile | 480px | WebP | `/imagenes/mobile/{fileName}.webp` | Imagen de cuerpo de nota en mobile |

Las 3 se generan y suben correctamente al guardar una nota desde el CMS — este
punto está bien.

**Corrección (2026-12-01): el backfill para contenido migrado también existe.**
No es necesario regenerar a mano — `content-server/scripts/` tiene dos scripts
dedicados, corridos como parte del proceso de migración de cada tanda de notas:

- `backfill-seo-image.ts`: para artículos con `image.src` pero sin `image.srcSEO`,
  descarga la imagen original, la reescala a 1200px de ancho y la reencoda a JPEG
  (calidad 80) vía `sharp`, la sube a `imagenes/seo/{slug}.jpg`, y guarda la URL en
  `image.srcSEO`. Dry-run por default, `--apply` para escribir.
- `backfill-mobile-image.ts`: mismo mecanismo para `image.srcMobile` — reescala a
  480px de ancho, WebP calidad 75, sube a `imagenes/mobile/{slug}.webp`. Procesa
  primero los artículos más nuevos (`publishedAt` desc) para poder priorizar con
  `--limit` el contenido que más se va a ver.

Según confirmó el usuario, estos scripts (o el equivalente manual con el mismo
resultado) se corren como parte de preparar cada tanda de notas migradas, antes de
subirlas — no es un paso pendiente separado. Ambos son además seguros de re-correr
(solo tocan artículos que todavía no tienen el campo) y no modifican `image.src`,
así que sirven igual como red de seguridad: si por algún motivo puntual quedó
algo sin esas variantes, una query rápida a Mongo (`image.srcSEO` o
`image.srcMobile` nulo/inexistente con `image.src` presente) lo detecta y se
puede correr `--apply` de nuevo sin riesgo antes del deploy.

### Cómo se consumen en el legacy

**No se usan en absoluto.** El legacy (`NotaImage.js`, `NotaCard.js`) sirve un
`<img>` plano apuntando directo a la URL del storage, **sin ninguna variante por
tamaño**: la misma imagen para desktop, mobile y `og:image`. No hay `srcset`, no
hay distinción mobile, y el `og:image:width/height` está hardcodeado en 300×300
sin relación al archivo real. Las imágenes de notas tampoco pasan por
`gatsby-plugin-sharp` (solo las imágenes locales del sitio, como el logo, tienen
ese procesamiento). Es decir: el concepto de 3 variantes es enteramente nuevo,
introducido junto con `content-admin`/`content-server` nuevos — el legacy nunca
lo tuvo.

### Cómo se consumen en el sitio nuevo

En `ArticleImage.tsx` (único componente de imagen de nota, reusado en notas y
cards/preview):

- **Si la nota tiene `srcMobile`** (campo opcional): se arma
  `srcSet="{srcMobile} 480w, {src} 800w"` + `sizes="(max-width: 600px) 480px, 800px"`
  — el browser elige la variante correcta según su viewport real. Esto es
  correcto y es justo el uso que se esperaría de la variante mobile.
- **`srcSEO`**: se usa en `nota.tsx` para `og:image`/`twitter:image`/JSON-LD,
  priorizándola sobre `src` (`article.image?.srcSEO || article.image?.src || ...`)
  — también correcto, es exactamente el propósito con el que se diseñó esa
  variante.
- `srcMobile`/`srcSEO` son campos opcionales en el modelo, pero como se detalla
  arriba, el backfill para llenarlos en contenido migrado ya existe y se corre
  como parte del proceso de migración. Si está al día, no hay gap real: toda nota
  migrada debería tener las 3 variantes igual que una nota nueva.
- **Único riesgo real que queda**: que el backfill no se haya corrido (todavía,
  o con `--apply`) sobre la última tanda migrada antes del deploy. Si eso pasa
  para alguna nota puntual, el síntoma sería: `og:image`/`twitter:image` cae al
  fallback `src` (WebP, 800px) en vez de la variante JPEG de 1200px — y algunos
  consumidores de Open Graph más viejos (WhatsApp/Facebook/LinkedIn) tienen
  soporte inconsistente de WebP para preview, a diferencia de JPEG que es
  universal, así que el preview al compartir podría no renderizar bien.

**Acción recomendada antes del deploy**: correr `backfill-seo-image.ts` y
`backfill-mobile-image.ts` (con `--apply`) una vez más sobre todo el contenido
antes de habilitar indexación, para asegurar que no quede ninguna nota reciente
sin las 3 variantes.

### Sobre `gatsby-plugin-image`

Sigue sin usarse para contenido remoto en el nuevo sitio (confirmado por código,
coincide con lo que ya decía `TODO.md`). No es bloqueante para el deploy — el
`srcset` manual de `ArticleImage.tsx` ya cubre el caso de mobile vs. desktop — pero
sigue siendo la rama pendiente para conseguir AVIF/lazy loading avanzado/CLS
reservado (`width`/`height` intrínsecos), que hoy no existen en ninguna de las 3
variantes servidas.

## 5. Impacto en bots: indexación tradicional vs. bots de IA

**Buena noticia de fondo, confirmada por código**: el nuevo sitio es **SSG puro**
para el contenido que importa — el HTML completo del cuerpo de la nota (incluida
la imagen principal como `<img src>` plano) se genera en build time y se sirve
sin depender de JavaScript del lado cliente. Esto significa que **cualquier bot,
ejecute o no JS, ve el artículo completo** — no hay diferencia de contenido visible
entre Googlebot (que sí renderiza JS) y crawlers más simples como GPTBot, CCBot o
PerplexityBot (que típicamente no lo hacen). Lo único que depende de JS del lado
cliente son funciones accesorias (dark mode, compartir, embeds de Twitter/
Facebook, hover de artículos relacionados) — nunca el texto ni la imagen principal.

**Lo que sí es idéntico entre bots hoy, y es una decisión pendiente, no un bug**:
ni el legacy ni el plan actual para el nuevo sitio distinguen en `robots.txt` entre
bots de indexación tradicional (Googlebot, Bingbot) y bots de entrenamiento/
respuesta de IA (GPTBot, ClaudeBot, Google-Extended, CCBot, PerplexityBot, etc.).
Todos caen bajo el mismo `User-agent: *`. Esto ya estaba señalado como pendiente en
`robots-txt-production-checklist.md` punto 4 y en `TODO.md` de
`politicaobrera-reloaded` — se repite acá porque es relevante para la conversación
de hoy:

- Si **no se toca nada**, al habilitar indexación (paso 2 del go-live checklist)
  el `User-agent: *` con `Allow: /` deja pasar a todos los bots por igual —
  tradicionales e IA. Esto es consistente con cómo corre hoy el legacy (que
  también permite todo, `Disallow:` vacío).
- Si se quiere **tratar distinto** a los bots de IA (permitir que el contenido se
  use para respuestas de asistentes pero no para entrenar modelos, o bloquear
  todo lo de IA mientras se deja pasar la indexación clásica, o al revés), hay que
  agregar bloques `User-agent:` individuales — el ejemplo concreto ya está en
  `robots-txt-production-checklist.md` punto 4.
- Esto es una decisión editorial/de negocio (¿el medio quiere que su contenido
  entrene modelos de IA? ¿quiere aparecer en respuestas de asistentes?), no algo
  que se pueda resolver solo con código — no bloquea el deploy, pero conviene
  decidirlo pronto para no dejarlo bloqueado/permitido por default sin haberlo
  pensado.

## 6. Mejoras concretas a `robots.txt` (pendientes, no bloqueantes)

El bloque propuesto en `go-live-checklist.md` paso 2 ya cubre lo básico (habilitar
indexación, declarar sitemaps). Esto es un detalle de qué más conviene ajustar en
ese mismo archivo, separado por tema:

**a. Declarar el sitemap de noticias** (ya mencionado, se repite acá por
completitud): agregar la línea `Sitemap: https://politicaobrera.com/news-sitemap.xml`
junto a la del sitemap general. Sin esto, Google News no tiene forma automática de
descubrirlo — hoy solo se linkea desde `llms.txt`.

**b. Bloquear explícitamente rutas de preview**: `/preview-nota` y
`/preview-portada` son vistas internas para el CMS (se abren en un iframe desde
`content-admin`), no contenido para indexar. Ya están en el bloque propuesto del
checklist — confirmar que queden ahí antes de habilitar indexación general, para
que no aparezcan nunca en resultados de búsqueda por accidente.

**c. Decidir política por tipo de bot (la pieza que falta, editorial)**: hoy
`User-agent: *` trata igual a Googlebot/Bingbot que a GPTBot/ClaudeBot/CCBot/
Google-Extended/PerplexityBot. Si se quiere separar, la forma es agregar un bloque
`User-agent:` por cada bot de IA que se quiera tratar distinto, **antes** del
bloque genérico `User-agent: *` (los bots respetan el bloque más específico que
matchee su propio user-agent, no el orden de aparición, pero conviene ese orden
para que se lea fácil). Dos variantes posibles, a elegir una vez decidido:

```
# Opción 1: permitir indexación/búsqueda de IA, bloquear solo entrenamiento
User-agent: GPTBot
Disallow: /

User-agent: CCBot
Disallow: /

User-agent: Google-Extended
Disallow: /

User-agent: *
Allow: /
```

```
# Opción 2: bloquear todo bot de IA (entrenamiento y respuesta), mantener
# solo indexación tradicional
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: CCBot
Disallow: /

User-agent: Google-Extended
Disallow: /

User-agent: PerplexityBot
Disallow: /

User-agent: *
Allow: /
```

No es una decisión técnica — es si el medio quiere que su contenido se use para
entrenar modelos de IA, y/o que aparezca citado en respuestas de asistentes como
ChatGPT/Perplexity. Mientras no se decida, dejar el `robots.txt` simple (sin
diferenciar) es una opción válida por default — equivalente a lo que ya hace el
legacy hoy (permite todo sin distinción).

**d. `facebookexternalhit`**: el legacy lo permite explícitamente aparte del
bloque general (para que arme bien la preview al compartir por WhatsApp/Facebook
incluso cuando todo lo demás estaba bloqueado en el sitio de prueba). Una vez que
`User-agent: *` tenga `Allow: /` en el sitio nuevo, ese bloque especial para
Facebook deja de ser necesario — queda cubierto por la regla general. Se puede
sacar sin perder nada.

## Resumen de acciones

**Para el momento del deploy** (además de las de `go-live-checklist.md`):
- Confirmar que `backfill-seo-image.ts`/`backfill-mobile-image.ts` se hayan
  corrido con `--apply` sobre toda la tanda de contenido migrada más reciente.
- Unificar el dominio en `gatsby-node.js`/`gatsby-config.ts` (siguen en
  `politicaobrerareloadedtest.web.app`) con los fallbacks que ya están en
  `politicaobrera.com` en `nota.tsx`/`SocialShareMeta.tsx` — mismo cambio del
  paso 3-4 del go-live checklist, remarcando que hoy hay mezcla de dominios entre
  archivos.
- Redirects: no requieren acción — el pipeline
  `generate-redirects-processed-files.js` → `article.redirects` → `createRedirect`
  en `gatsby-node.js` ya cubre esto.

**Recomendadas, no bloqueantes, para hacer pronto después del deploy**:
- Agregar `dateModified`/`article:modified_time` en `nota.tsx` (el dato
  `publishedAt` ya está disponible en la query, solo falta usarlo en el Head).
- Agregar `twitter:site` (cuenta del medio) y opcionalmente `twitter:creator`
  (cuenta del autor, si la tiene) en `nota.tsx`/`SocialShareMeta.tsx` — bajo
  impacto, solo cambia si aparece la atribución "De @cuenta" en la tarjeta de
  Twitter al compartir.
- Aplicar las mejoras de `robots.txt` de la sección 6 (sitemap de noticias,
  sacar el bloque de `facebookexternalhit` que deja de hacer falta, y la decisión
  editorial de política de bots de IA cuando se resuelva).
