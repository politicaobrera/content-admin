# Archivo histórico — análisis para migrar a nuestro CMS

Contexto: el archivo histórico de Política Obrera fue armado por un desarrollador externo
al proyecto (sin coordinar con este plan ni integrarlo al CMS/content-server), como un
sitio aparte en Cloudflare Pages. Contiene material real y valioso (ediciones históricas
escaneadas, libros, folletos) que sí queremos incorporar a nuestro sistema, pero bajo
nuestro propio modelo de datos y presentación — no copiando su sitio.

**Nota sensible sobre EDM**: hay una disputa legal en curso sobre esta publicación (el
usuario reporta que el contenido de EDM les fue tomado/apropiado por este tercero). El
usuario confirmó el 2026-12-04 que SÍ quiere traerse las TAPAS de EDM desde el archivo
del otro (son imágenes de la propia tapa histórica de la revista, contenido originado
por el propio equipo aunque re-publicado por el tercero), mientras no haya un pedido
judicial que obligue a bajarlo. Las NOTAS de texto completo y el PDF de EDM NO están
confirmadas para traer — ver sección "Notas de texto completo: comparación pendiente"
más abajo, todavía sin hacer.

Este documento es el análisis previo a escribir el script de scraping real. No se bajó
contenido todavía, solo se relevó la estructura.

## `Issue.chapters` implementado (2026-12-04) — notas transcriptas en publicaciones

A partir de la corrección de arriba (hay 2 tipos de "nota" distintos: artículos reales
re-indexados vs. transcripciones de facsímil), el usuario pidió extender `Issue` para
soportar lo mismo que ya soporta `Work.chapters` — contenido transcripto con su propio
autor/fecha, sin depender de que exista un `Article` real detrás. Implementado, no solo
diseñado:

- `content-server/src/models/work.model.ts`: `ChapterSchema` ahora exportado (antes
  privado al archivo) y extendido con `author` (string libre, NO ObjectId a `AuthorModel`
  — el archivo del otro a veces firma sin link a una ficha propia) y `publishDate`
  (Date), ambos opcionales porque `Work` no los necesita (atribución ya a nivel de obra).
- `content-server/src/models/issue.model.ts`: nuevo campo `chapters: [ChapterSchema]`,
  reusando el mismo schema. Convive con `articles` (no son excluyentes — un número puede
  tener ambos: `articles` reales para notas que ya se publicaron en politicaobrera.com,
  `chapters` para contenido que solo existe en el PDF escaneado).
- `content-server/src/controllers/issues.controller.ts`: `chapters` agregado al
  destructuring de `create` y `createIssueMigrated` (este último ya pensado para "scripts
  de migración de contenido legacy y carga manual de contenido histórico" — el
  comentario preexistente ya anticipaba este caso de uso). `update` no necesitó cambios
  (usa `{...req.body}` sin filtrar campos).
- `content-admin`: nuevo tipo compartido `app/types/chapter.ts` (`ChapterType`), del que
  `WorkChapterType` ahora es alias (sin romper nada existente). `IssueType.chapters?`
  agregado. `ChapterEditor.tsx` se movió de `app/works/components/` a
  `app/components/chapters/` (ya no es específico de Works) y ganó un prop
  `showAuthorAndDate` (false por default, así `WorkForm` no muestra campos que no
  necesita) con inputs de autor (texto libre) y fecha. `IssueForm.tsx` ahora lo usa con
  `showAuthorAndDate` activado, debajo del selector de artículos existente, disponible
  para TODAS las publicaciones (decisión del usuario: aunque hoy solo se vaya a usar en
  las 3 revistas sin flujo editorial propio, no tiene sentido limitarlo a esas).

Tipos/lint/tests verificados en los 3 repos tras el cambio — sin errores nuevos.

**Pendiente**: el script de scraping (`import-archivo-tapas.ts`) sigue siendo SOLO de
tapas — no se escribió todavía el scraper que llene `Issue.chapters` desde las notas
`.nota`/`.cuando`/`.firma`/`.lectura` del archivo del otro (estructura ya confirmada más
abajo, en "Notas de revista SÍ están completas inline"). Hacerlo cuando se decida qué
publicaciones scrapear con notas (recordar: SOLO para las 3 viejas sin flujo editorial
propio —`edm`, `internacionalismo-primera-epoca`, `el-obrero-internacional`,
`world-revolution`— nunca para `internacionalismo` que ya tiene sus `Article` reales).

## Sitios involucrados

- `https://po-prototipo.pages.dev/` — prototipo de sitio público del otro desarrollador.
- `https://archivo-po.pages.dev/archivo/` — el archivo histórico en sí (dominio aparte).
- Ojo: algunos links dentro del archivo apuntan a `po-prototipo-2.pages.dev` en vez de
  `archivo-po.pages.dev` (visto en la colección "Folletos") — **verificar antes de
  scrapear si son el mismo deploy/contenido o si divergen**, podría ser simplemente un
  alias o un dominio viejo que quedó linkeado por error.

## Estructura de URLs del archivo

- `/archivo/` — home del archivo (buscador, accesos a colecciones/temas/autores).
- `/archivo/coleccion/<slug-coleccion>` — listado de ejemplares de una colección.
- `/archivo/publicacion/<slug-ejemplar>` — detalle de un ejemplar/número. Para las
  colecciones viejas (facsímil), este es el nivel más granular: no desglosa notas
  individuales, solo título, fecha, y el link al facsímil (ver abajo). Para la colección
  moderna de Política Obrera (agrupada por mes), esta misma vista sí lista las notas,
  pero **inline en la misma página** (anchors tipo `#npoliticaobrera-297-...`), no como
  páginas separadas por nota.
- `/archivo/tema/<slug-tema>`, `/archivo/autores`, `/archivo/buscar?q=...` — navegación
  secundaria, no hace falta scrapearla (son vistas derivadas del mismo contenido).

## Facsímiles

Al menos un ejemplar revisado (Política Obrera N° 12, 1967) enlaza su facsímil como un
PDF alojado en **Google Drive** (`drive.google.com/uc?export=download&id=...`), no en el
propio dominio del archivo. Esto es importante para el script: los PDFs no están
necesariamente bajo el control del otro desarrollador a largo plazo (son archivos de un
Drive personal/compartido), así que conviene descargarlos y subirlos a nuestro propio
storage (Firebase, como ya hace `content-admin` con imágenes) en vez de solo guardar el
link de Drive.

## Las 9 colecciones y a dónde mapea cada una

| Colección (slug) | Período | Formato | Ítems | ¿Migrar? | Destino propuesto |
|---|---|---|---|---|---|
| `politica-obrera` | 1964-1982 | Facsímil (PDF en Drive) | 329 ejemplares | Sí | Publicaciones (revista "Política Obrera", histórica) |
| `politica-obrera-2020` | 2019-2026 | Notas de texto web (sin PDF, "0 en facsímil") | ~16.772 notas | **No** — ya las tenemos en nuestra propia base | — |
| `prensa-obrera` | 1982-2019 | Facsímil desde N°168, con texto buscable | 1.411 ejemplares, 50.091 notas | Sí | Publicaciones (revista "Prensa Obrera") |
| `internacionalismo` | 1980-1983 | Facsímil (tapas), 83 notas | 6 números | Sí | Publicaciones (revista teórica) |
| `edm` (En Defensa del Marxismo) | 1990-2019 | Facsímil (52/53), 663 notas | 53 números | Sí | Publicaciones (revista teórica) |
| `internacionalismo-edm` | (sin relevar aún) | — | — | Por revisar | — |
| `el-obrero-internacional` | 2004-2009 (+ reediciones 2018) | Facsímil | 7 números, 147 notas | Sí | Publicaciones |
| `world-revolution` | (sin relevar aún) | — | — | Por revisar | — |
| `libros` | — | PDF/texto, ~40+ títulos (Altamira, Rieznik, Trotsky, otros clásicos marxistas) | ~40 | Sí | **Obras** (ej. junto a cosas tipo "El Manifiesto Comunista") |
| `folletos` | 1969-2014+ | PDF/texto, 24 folletos | 24 | Sí | Obras o Publicaciones — a definir (ver nota abajo) |

**Nota sobre folletos vs. libros**: la línea entre "folleto" y "libro" en el archivo del
otro sitio es la categoría que él le puso, no necesariamente cómo nosotros queremos
clasificarlos. Varios folletos son más bien documentos internos/partidarios cortos
(boletines, plataformas, resoluciones de congresos) que podrían no encajar en "Obras"
igual que Trotsky/Altamira — a decidir caso por caso o con una regla simple (extensión,
¿tiene ISBN/autor de peso teórico vs. documento interno?).

**Pendiente de relevar**: `world-revolution` (no se llegó a revisar su estructura en este
pase). `internacionalismo-edm` ya se relevó, ver sección de mapeo de nombres abajo.

## Mapeo de nombres: nuestras publicaciones vs. colecciones del archivo

Nuestro sitio (`politicaobrerareloadedtest.firebaseapp.com/publicaciones`) tiene 4
publicaciones. Se corresponden así con las colecciones del archivo del otro:

| Nuestra publicación (slug) | Colección equivalente en el archivo | Coincide en cantidad de números |
|---|---|---|
| `internacionalismo-primera-epoca` | `internacionalismo` (1980-1983) | Sí — 6 y 6 |
| `internacionalismo` (nuestra, 2025-2026) | `internacionalismo-edm` (18 números, 2025-2026, "segunda época de EDM") | Sí — 18 y 18 |
| `edm` | `edm` (1990-2019) | Sí — 52 y 53 (el archivo tiene 1 número extra: "Digital" sin número de edición, `edm-digital-sin-numero`, sin tapa) |
| `el-obrero-internacional` | `el-obrero-internacional` (2004-2018) | Sí — 7 y 7 |

**Conclusión del gap real**: la cantidad de números coincide casi exacto en los 4 casos
(confirmamos que no nos faltan números enteros, salvo revisar el caso `edm-digital-sin-numero`).
Lo que SÍ falta es la calidad del contenido de cada número:

- **Tapas**: confirmado con WebFetch que nuestras tapas en los 4 casos son **genéricas /
  placeholder** (misma imagen repetida, alojada en nuestro propio Firebase), mientras que
  el archivo del otro tiene una **tapa real escaneada por número**, en
  `https://archivo-po.pages.dev/archivo/tapas/<slug>.jpg` (ej.
  `archivo/tapas/edm-1.jpg`, `archivo/tapas/internacionalismo-edm-5.jpg`). Este es el gap
  más claro y el de menor riesgo para scrapear primero: son ~83 imágenes entre las 4
  publicaciones (18+6+53+7-1 sin tapa), sin lógica de parseo de notas/PDF de por medio.
- **PDFs**: no se confirmó en esta pasada si el archivo tiene PDF descargable por número
  para estas 4 publicaciones específicas (el ejemplo de PDF en Drive que se vio fue de
  `politica-obrera` N°12, una colección distinta). A revisar antes de asumir que hay PDF
  para completar acá también.
- **Notas con texto completo**: `edm` indexa 663 notas, `internacionalismo-edm` 62,
  `el-obrero-internacional` 147, `internacionalismo` 83 — habría que confirmar cuántas de
  esas notas YA están cargadas como artículos/contenido de cada `issue` nuestro vs.
  cuántas faltan (no relevado en esta pasada, point de partida: nuestras páginas de
  publicación no mostraron conteo de notas en el resumen de WebFetch, revisar directo en
  `content-server` cuántos `articles` tiene cada `issue` existente).

## Dominio correcto confirmado

Se comparó con `curl`/`diff` el contenido de `/archivo/coleccion/edm` entre
`archivo-po.pages.dev` y `po-prototipo-2.pages.dev` (el prototipo más nuevo del otro
desarrollador, el que mencionó como "definitivo"): **sirven exactamente el mismo
contenido** (mismas 53 entradas). El script usa `po-prototipo-2.pages.dev` como base.

## Estructura real del HTML confirmada (no vía WebFetch/IA, con `curl` directo)

El archivo es generado con Astro (SSR, no requiere JS para la grilla de números —
confirmado que el HTML crudo de `curl` ya trae todo). Cada colección
(`/archivo/coleccion/<slug>`, redirige a la versión con `/` final) tiene esta estructura,
igual en las 4 publicaciones relevantes:

```html
<div class="tapas" id="grilla">
  <a class="tapa" href="/archivo/publicacion/edm-5" data-anio="1990" data-mes="12">
    <div class="marco">
      <img src="/archivo/tapas/edm-5.jpg" alt="" loading="lazy">
      <span class="insignia">11 notas</span>
    </div>
    <div class="rot">En Defensa del Marxismo N° 5</div>
    <div class="met">1990-12-01</div>
  </a>
  ...
</div>
```

Selectors usados: `.tapas a.tapa` (cada ítem), `.rot` (título, de donde se extrae el N°
con regex `N[°º]\s*(\d+)`), `img` (tapa), `href` (detalle). Confirmado con un script de
prueba real contra las 4 colecciones:

| Colección archivo | Ítems | Sin N° parseable |
|---|---|---|
| `edm` | 53 | 1 ("EDM Digital" — caso especial sin número, confirmado) |
| `el-obrero-internacional` | 7 | 0 |
| `internacionalismo` | 6 | 0 |
| `internacionalismo-edm` | 18 | 0 |

## Marcador de tapa genérica confirmado

Con `curl` directo contra `politicaobrerareloadedtest.firebaseapp.com/publicaciones/edm/`
se confirmó el `src` real de nuestra tapa placeholder:
`.../revistas%2Fedm%2Fcovers%2Fedm-cover-generica.png?alt=media&token=...` — el
substring `cover-generica` es el marcador real usado por el script (antes era una
adivinanza, ya corregido). **Falta confirmar** que las otras 3 publicaciones siguen el
mismo patrón `<slug>-cover-generica` antes de correr `--apply` sobre ellas — si el primer
dry-run de alguna reporta todo salteado por "no-genérica", revisar a mano con curl el
`src` real de esa publicación específica.

## Script listo (dry-run funcional, falta validar contra la DB real)

`content-server/scripts/import-archivo-tapas.ts` — hace todo el scraping real (parseo de
HTML confirmado y probado contra las 4 colecciones, ver tabla arriba) y queda listo para:

**Actualizado 2026-12-04: ahora también backfillea `publishDate`**, no solo la tapa.
Pedido del usuario al notar que nuestras 4 publicaciones no muestran fecha de
publicación del número — confirmado con curl que el campo está vacío en los 4 casos, y
que el sitio público (`politicaobrera-reloaded/src/templates/publicacion.tsx`) ya
renderiza `issue.publishDate` condicionalmente (`issue.publishDate ? ... : ""`), así que
es puro backfill de dato, sin ningún cambio de código necesario del lado del front.
Probado con un script de prueba aislado: 0 casos sin fecha parseable en las 4
colecciones (el `.met` de cada ítem siempre trae fecha ISO completa `YYYY-MM-DD`,
incluso en los casos sin tapa de `internacionalismo-edm` y en "EDM Digital"). Tapa y
fecha son backfills INDEPENDIENTES en el script -- un `Issue` puede necesitar uno, el
otro, ambos, o ninguno; nunca pisa un `publishDate` ya cargado.

```bash
# dry-run (no escribe nada, solo loguea qué haría) -- correr esto primero
npx ts-node scripts/import-archivo-tapas.ts

# solo una publicación puntual
npx ts-node scripts/import-archivo-tapas.ts --solo=edm

# recién después de revisar el dry-run completo, aplicar de verdad
npx ts-node scripts/import-archivo-tapas.ts --apply
```

Requiere las mismas env vars de Firebase Admin que ya usan
`scripts/backfill-seo-image.ts`/`scripts/migrate-main-image-webp.ts`
(`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`,
`FIREBASE_STORAGE_BUCKET`) y conexión a Mongo (mismo `connect()` que el resto de
scripts). **Todavía no se corrió contra la base real** (ni siquiera en dry-run, que ya
necesita conexión a Mongo) — pendiente para cuando el usuario lo corra.

Pendiente real antes de `--apply`, en orden:
1. Correr `--solo=edm` en dry-run primero (la colección con el caso especial "EDM
   Digital" ya detectado) y revisar que los N° 1-52 matcheen 1:1 contra los `Issue`
   existentes de nuestra publicación `edm`.
2. Revisar el warning de "EDM Digital" — confirmar que no corresponde a ningún `Issue`
   real nuestro antes de decidir si se ignora para siempre.
3. Repetir dry-run para las otras 3 publicaciones, prestando atención a si
   `GENERIC_COVER_MARKERS` matchea bien (ver sección de arriba).
4. Recién con todos los dry-runs revisados y conformes, correr con `--apply`.

## Caso puntual revisado a pedido: `internacionalismo-edm` = nuestra "Internacionalismo"
(segunda época)

Confirmado con `curl` número por número (2026-12-04), de los 18 números:

- **Con tapa real en el archivo** (gap real a cubrir, si la nuestra sigue siendo
  genérica): N° 1, 2, 3, 4, 5, 6, 7, 8, 12, 13 — 10 números.
- **Sin tapa ni en el archivo del otro** (no hay nada que migrar, ambos estamos igual):
  N° 9, 10, 11, 14, 15, 16, 17, 18 — 8 números, marcados en su sitio con un badge
  "sin PDF" además de no tener imagen.

Esto confirma que el script actual (que ya skipea cuando `coverUrl` es `null`) se
comporta bien para este caso sin necesitar ningún cambio.

Ejemplo de tapa real para referencia:
`https://po-prototipo-2.pages.dev/archivo/tapas/internacionalismo-edm-1.jpg`

## Revisión en profundidad: "Libros" y "Folletos" — NO son como las revistas

A pedido del usuario se revisó con `curl` (no WebFetch) la estructura real de estas dos
colecciones y de qué datos adicionales habría que extender en nuestros modelos para
migrarlas bien. **No se migró nada, solo investigación.**

### Diferencia estructural clave vs. las revistas (edm, internacionalismo, etc.)

El listado de `/archivo/coleccion/libros` y `/archivo/coleccion/folletos` usa el MISMO
selector `.tapas a.tapa` que las revistas, pero con una forma de `.met` distinta y un
dato importante: **las imágenes de tapa de libros/folletos están alojadas en un dominio
externo ajeno al archivo** (`revistaedm.com`, un sitio de WordPress, no
`po-prototipo-2.pages.dev`), a diferencia de las revistas que usan
`/archivo/tapas/<slug>.jpg` propio. Ejemplo real:
`https://revistaedm.com/wp-content/uploads/2020/11/Teoria-marxista-y-estrategia-politica.png`

Esto es importante dos veces: (1) el script de tapas actual asume que `imgSrc` relativo
se resuelve contra `ARCHIVO_BASE` — para libros/folletos esto en la práctica funciona
igual porque `new URL()` respeta URLs absolutas, pero el *riesgo real* es que
`revistaedm.com` es un dominio de un tercero que el otro desarrollador no controla
necesariamente a largo plazo, razón de más para bajar y re-subir a nuestro Firebase en
vez de solo linkear; (2) **`.met` en libros trae DOS valores** (autor y año) en vez de
uno (solo fecha, como las revistas) — necesita su propio parser, no se puede reusar
`parseCollectionPage()` tal cual.

Ejemplo real de "Teoría marxista y estrategia política" (Jorge Altamira, 1998):
```html
<a class="tapa" href="/archivo/publicacion/libro-teoria-marxista-y-estrategia-politica" data-anio="1998" data-mes="01">
  <div class="marco">
    <img src="https://revistaedm.com/wp-content/uploads/2020/11/Teoria-marxista-y-estrategia-politica.png">
  </div>
  <div class="rot">Teoría marxista y estrategia política</div>
  <div class="met">Jorge Altamira</div>
  <div class="met">1998</div>
</a>
```

**Pero no todos los ítems de "folletos" tienen autor** — ejemplo real, "Plataforma
Nacional del Partido Obrero" (1983), un documento institucional sin firma personal:
```html
<a class="tapa" href="/archivo/publicacion/libro-plataforma-nacional-del-partido-obrero" data-anio="1983" data-mes="01">
  <div class="marco">
    <img src="https://revistaedm.com/wp-content/uploads/2021/07/Plataforma-nacional-del-Partido-Obrero-1983.jpg">
  </div>
  <div class="rot">Plataforma Nacional del Partido Obrero</div>
  <div class="met">1983</div>  <!-- un solo .met: no hay autor -->
</a>
```
Confirmado también en la página de detalle de este folleto: no hay autor mencionado en
ningún lado, ni como persona ni como firma institucional explícita más allá del título.

### Ambas colecciones comparten el mismo patrón de PDF (Google Drive)

Confirmado en el detalle de "Teoría marxista y estrategia política" y de "Plataforma
Nacional del Partido Obrero": ambos enlazan un PDF vía
`drive.google.com/uc?export=download&id=...` (mismo patrón ya visto en `politica-obrera`
N°12). Mismo razonamiento de antes: descargar y re-subir a nuestro Firebase, no depender
del Drive de un tercero.

### Choque real contra nuestro modelo `Work` — DUDA A RESOLVER, no inventar una respuesta

`content-server/src/models/work.model.ts` exige:
- `authors`: array con **al menos 1** autor (`validate` explícito, "una obra necesita
  al menos un autor") — **un folleto institucional sin autor persona (como "Plataforma
  Nacional del Partido Obrero") no entra tal cual en este modelo.** Opciones a decidir
  con el usuario, ninguna implementada:
  (a) crear un `Author` tipo "Partido Obrero" (institución, no persona) y usarlo como
      autor de estos casos — el modelo `Author` no distingue persona/institución hoy,
      sería un uso nuevo del mismo campo;
  (b) extender `Work` para que `authors` sea opcional en casos documentados como
      institucionales (requiere tocar el schema y su `validate`);
  (c) no migrar como `Work` los documentos sin autor persona, y pensar otro destino
      (¿`Resource` tipo documento, sin el aparato de capítulos/licencia de `Work`?).
- `license`: enum cerrado `"dominio-publico" | "cc-by-sa"`, **obligatorio**. Ninguna
  página de detalle revisada (libro de Altamira, folleto institucional) menciona
  explícitamente una licencia. Para `import-marxists-works.ts` esto se resolvió fácil
  porque Marx/Engels son dominio público por los plazos de copyright (autor fallecido
  hace más de 70 años) — **pero Altamira/Rieznik y la producción del propio Partido
  Obrero NO son necesariamente dominio público** (son autores/organización
  contemporáneos). Hay que decidir con el usuario qué valor de licencia correspondería
  acá, o si hace falta ampliar el enum (ej. agregar algo como `"uso-interno"` /
  `"todos-los-derechos-reservados-pero-republicado-con-permiso"`) — no se puede migrar
  nada de "Libros"/"Folletos" a `Work` sin resolver esto primero, sería inventar un dato
  legal que nadie confirmó.
- `sourceUrl`/`sourceLabel`: obligatorios también, pero sin problema — se pueden llenar
  con la URL del archivo del otro y una label tipo "Archivo histórico de Política
  Obrera", mismo criterio que ya usa `import-marxists-works.ts` para marxists.org.

### "Folleto" vs. "Libro" como categoría del otro sitio — confirmado que es arbitraria

Ya se había anotado como sospecha; ahora confirmado con datos reales: ambas colecciones
usan la MISMA convención de URL (`/archivo/publicacion/libro-<slug>`, incluso los
folletos llevan el prefijo "libro-") y la misma estructura de ítem. La única diferencia
observada es editorial (qué puso el otro desarrollador en cada lista), no estructural.
Nuestra clasificación en `Work` (si migramos) no tiene por qué calcar esa división.

## Notas de revista SÍ están completas inline en el detalle (confirmado)

Revisado el detalle de `edm-5` (`/archivo/publicacion/edm-5`): tiene una sección
"Notas de este número" con el contenido COMPLETO de cada nota inline (no hace falta otra
request), estructura:
```html
<div class="nota" id="nedm-258" data-nota="edm-258">
  <div class="cuando">1 de diciembre de 1992</div>
  <details>
    <summary>
      <a class="tit" href="#nedm-258">Los cambios "democráticos" en Bulgaria</a>
      <div class="firma"><span>Mincho Hristov Kuminev</span></div>  <!-- autor SIN link -->
    </summary>
    <div class="lectura">...cuerpo completo...</div>
  </details>
</div>
```
El `.firma` a veces es texto plano (autor sin página propia en el archivo, ej. "Mincho
Hristov Kuminev") y a veces un link a `/archivo/autor/<slug>` (ej. Pablo Rieznik, que sí
tiene ficha de autor en el archivo del otro). Esto es relevante para el matching contra
nuestro `AuthorModel` (por nombre, `getAuthorByName`) — mismo patrón ya usado en
`import-marxists-works.ts`, debería andar bien acá también, pero NO se probó este
matching específico todavía (0 notas migradas hasta ahora, solo tapas están en el
script).

## Lista clasificada: a dónde iría cada cosa (y qué dudas quedan abiertas)

### A Publicaciones (`Publication`/`Issue`) — alta confianza, mismo modelo que ya usamos

| Ítem | Qué falta migrar | Duda abierta |
|---|---|---|
| `politica-obrera` (1964-1982) | Tapas + PDF facsímil (si existen tapas — no confirmado con curl todavía, solo se vio 1 PDF de ejemplo) | Confirmar con curl si esta colección tiene tapas tipo `/archivo/tapas/...` igual que edm, o solo el PDF |
| `prensa-obrera` (1982-2019) | Tapas + PDF + texto de notas desde N°168 | No confirmado si pagina (1.411 ejemplares es mucho para una sola página — a diferencia de las 4 revistas chicas ya confirmadas sin paginación) |
| `internacionalismo` (1980-1983, = nuestra `internacionalismo-primera-epoca`) | Tapas (6 números, confirmar con curl cuántas tienen tapa real) | Ninguna nueva, mismo patrón que ya cubre el script |
| `edm` (1990-2019) | Tapas (52 números + "EDM Digital" sin número) + notas (663 indexadas) | El caso "EDM Digital" sin N° — a qué `Issue` nuestro corresponde, si corresponde a alguno |
| `internacionalismo-edm` (2025-2026, = nuestra `internacionalismo`) | Tapas para N° 1-8,12,13 (confirmado arriba) + notas (62 indexadas) | Ninguna nueva para tapas; notas sin probar todavía |
| `el-obrero-internacional` (2004-2018) | Tapas (7 números) + notas (147 indexadas) | Ninguna nueva para tapas; notas sin probar todavía |
| `world-revolution` | Sin relevar todavía (pendiente de esta sesión también) | Relevar antes de clasificar |

### A Obras (`Work`) — BLOQUEADO hasta resolver license/authors, no migrar sin decisión

| Ítem | Qué tiene el otro que nosotros no | Duda abierta (bloqueante) |
|---|---|---|
| Colección "Libros" (~40 títulos: Altamira, Rieznik, Trotsky, otros) | PDF completo (Drive) + tapa (dominio externo `revistaedm.com`) + autor + año, para contenido que hoy no tenemos en absoluto | `license` obligatoria en nuestro modelo, sin valor claro para producción propia del partido (no es dominio público como Marx) — **decidir con el usuario antes de tocar nada** |
| Colección "Folletos" (24 ítems, mezcla de documentos institucionales y textos con autor) | Igual que arriba | Mismo problema de `license`, MÁS: varios no tienen autor persona (`Work.authors` exige mínimo 1) — decidir si se crea un `Author` institucional, se migra como otra cosa, o se dejan afuera |

### Dudosas / sin clasificar todavía

- **`world-revolution`**: nunca se llegó a relevar en ninguna de las dos sesiones.
  Pendiente antes de poder decir a dónde iría.
- **Trotsky en "Libros"**: 6 títulos de Trotsky en la colección del otro. Trotsky murió
  en 1940 — probablemente SÍ sea dominio público (como Marx/Engels en
  `import-marxists-works.ts`), a diferencia de Altamira/Rieznik que siguen vivos o
  fallecieron hace poco. Si se migra "Libros" a `Work`, estos títulos de Trotsky podrían
  separarse del resto (license `dominio-publico`, igual que los otros `Work` ya
  existentes) mientras el resto queda bloqueado por la duda de licencia.
## CORRECCIÓN IMPORTANTE (2026-12-04): las notas NO son todas lo mismo

El usuario notó algo que cambia la clasificación de abajo: hay DOS tipos de "nota" muy
distintos mezclados en lo que antes se trató como un solo caso ("notas de revista ->
Article"), confirmado con datos reales comparando el `id` HTML de cada nota:

- **`internacionalismo-edm` (2025-2026, = nuestra publicación `internacionalismo`)**: sus
  notas tienen `id="npoliticaobrera-revista/15270-..."` o `id="npoliticaobrera-15264-..."`
  — el número (`15270`, `15264`) es un `articleId` REAL de nuestro `ArticleModel`. Estas
  notas **ya existen como `Article` en nuestra base** (primero se publicaron en
  politicaobrera.com como notas normales, con autor/sección/articleId propios — el
  archivo del otro solo las re-indexa bajo "N° de revista" a modo de compilado). **NO hay
  contenido nuevo que migrar acá.** Lo único que valdría revisar (no decidido todavía) es
  si nuestro `Issue.articles` de cada número de `internacionalismo` ya tiene esos
  `Article` bien vinculados por `articleId`, o si falta vincularlos (vincular ≠ crear
  contenido nuevo).
- **`edm` (1990-2019, vieja), `internacionalismo` primera época (1980-1983),
  `el-obrero-internacional` (2004-2018)**: sus notas tienen `id="nedm-258"` y similares —
  un contador interno inventado por el propio archivo del otro, SIN relación con ningún
  `articleId` nuestro. Son transcripciones de texto digitalizado desde el facsímil
  impreso escaneado, sin flujo editorial web propio. **Esto se parece mucho más a
  `Work.chapters`** (texto largo con atribución/fuente, importado de un documento físico)
  que a `Article` (nota del día a día con autor/sección/tags del flujo normal del CMS).
  Confirmado con curl 2026-12-04 en las 3 colecciones viejas: `internacionalismo-1`
  (primera época) usa `id="nedm-2858"` y similares, `el-obrero-internacional-1` usa
  `id="nedm-2782"` y similares — mismo contador interno `nedm-XXXX` que `edm`, un ID
  global del propio archivo del otro (no por publicación), sin relación con ningún
  `articleId` nuestro en ninguna de las 3.

Esto invalida la fila de la tabla de abajo que decía "notas (×××) → Article, alta
confianza" para las 4 revistas por igual — era un mapeo prematuro, hecho antes de mirar
el `id` real de cada nota. Revisar la tabla "A Publicaciones" con este criterio nuevo
antes de decidir cómo migrar las notas de cada colección.

## Decisiones ya tomadas (2026-12-04) — implementadas

1. **`Work.authors` ya NO exige mínimo 1 autor** — el usuario confirmó que se permite
   (`content-server/src/models/work.model.ts`, quitado el `validate` que lo exigía, ahora
   `default: []`). Documentos institucionales sin firma personal (ej. "Plataforma
   Nacional del Partido Obrero") ya pueden migrarse a `Work` sin inventar un autor falso.
   Ajustado también `content-admin/app/works/components/WorkDetail.tsx` (no muestra la
   línea de autor si no hay ninguno) — el sitio público (`WorkAuthors.tsx`) ya toleraba
   el caso de array vacío sin cambios.
2. **`Work.license` ahora acepta `"cc-by"` además de `"dominio-publico"`/`"cc-by-sa"`**
   — confirmado que son licencias Creative Commons DISTINTAS (CC BY no exige que la obra
   derivada mantenga la misma licencia; CC BY-SA sí, cláusula "copyleft"). El usuario
   reportó (vía un tercero) que la mayoría del contenido del otro sitio sería CC BY, no
   CC BY-SA — se agregó como valor nuevo del enum en vez de asumir que son lo mismo.
   Actualizado: `work.model.ts` (enum), `content-admin/app/types/work.ts`,
   `WorkForm.tsx`/`NewWorkForm.tsx` (selector), y en el sitio público los 3 lugares que
   mostraban la licencia con un if binario (`obra.tsx`, `capitulo.tsx`,
   `ChapterOverlay.tsx`) ahora distinguen las 3 licencias.
3. **EDM: confirmado que SÍ se quieren migrar las TAPAS** (no las notas/PDF todavía, ver
   sección de abajo) pese a la disputa legal en curso, porque son imágenes de contenido
   originado por el propio equipo. `edm` ya estaba en `MAPPINGS` del script de tapas
   desde su primera versión (nunca se sacó del código, solo se pausó verbalmente la
   ejecución) — no hizo falta ningún cambio para habilitarla, correr
   `npx ts-node scripts/import-archivo-tapas.ts --solo=edm` (dry-run) cuando se quiera.
   Confirmado con curl 2026-12-04: de ~51 números de EDM en nuestra base, **50 hoy usan
   la tapa genérica** (ninguno tiene todavía una tapa real cargada) — el archivo del
   otro tiene tapa real para 52 de sus 53 (falta "EDM Digital").

## Notas de texto completo de EDM — comparación PENDIENTE, no hecha todavía

El archivo del otro indexa 663 notas con texto completo para EDM (título, autor, fecha,
cuerpo, ver sección "Notas de revista SÍ están completas inline" más arriba). **No se
comparó** cuántas de esas 663 ya existen como `Article` en nuestros `Issue` de EDM vs.
cuántas faltan — sería necesario, por cada uno de nuestros ~51 `Issue` de `edm`, contar
`articles.length` y comparar contra el número de "notas" que el archivo del otro reporta
para ese mismo N° (visible en el `.insignia` de la grilla, ej. "11 notas" para edm-5).
Esto es dato, no decisión legal — se puede hacer en modo solo-lectura sin tocar nada, pero
no se hizo en esta sesión. El usuario pidió aclaración de qué significa esto, no pidió
todavía que se ejecute la comparación.

## Diseño propuesto del script de scraping

**No usar fetches resumidos por IA uno por uno** (lo que se usó en esta investigación
inicial) — a esa escala (miles de ítems) es lento, caro, y un modelo intermedio puede
truncar/alucinar URLs o contenido (ya pasó una vez en este análisis: inventó una URL de
nota individual que en realidad no existe, porque el contenido real era un anchor
interno). El script final debe ser un scraper de verdad: fetch + parseo de HTML (ej. con
`cheerio` en Node, consistente con el stack de `content-server`/`content-admin`), sin
pasar por un modelo de lenguaje para extraer los datos.

Pasos sugeridos:

1. **Confirmar `internacionalismo-edm` y `world-revolution`**, y resolver la duda del
   dominio `po-prototipo-2.pages.dev` vs `archivo-po.pages.dev`.
2. **Por cada colección a migrar** (todas menos `politica-obrera-2020`):
   - Scrapear `/archivo/coleccion/<slug>` para listar todos los ejemplares/ítems y sus
     URLs de detalle (con paginación si la hay — no confirmado todavía si las colecciones
     grandes como `prensa-obrera` paginan o cargan todo de una).
   - Por cada ejemplar, scrapear `/archivo/publicacion/<slug-ejemplar>` y extraer:
     número/título, fecha, URL del PDF/facsímil (si es de Drive, descargarlo y
     re-subirlo a Firebase Storage en vez de linkear a Drive), y si la página lista
     notas inline, extraer cada nota (título, autor, fecha, texto, sección/tema si lo
     tiene).
   - Guardar todo crudo primero en un JSON intermedio (por colección), para revisión
     manual antes de insertar nada en la base de contenido real — así se puede chequear
     calidad/completitud antes de comprometerse al mapeo final a `publications`/`issues`/
     `resources`/`works` del lado de `content-server`.
3. **Recién después de la revisión manual del JSON**, escribir el import real hacia
   `content-server` (probablemente como un script de backfill, mismo patrón que
   `scripts/backfill-mobile-image.ts` mencionado en `CLAUDE.md` de ese repo).

## Siguiente paso

Retomar la investigación de las dos colecciones pendientes de relevar, confirmar el tema
del dominio duplicado, y recién ahí escribir el script real de scraping (punto 2 de
arriba) apuntado a un JSON local, antes de tocar la base de datos de `content-server`.
