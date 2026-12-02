import clsx from "clsx"
import { ArticleWithID } from "../context/PortadaDraftContext"

interface LayoutSchematicPreviewProps {
  slug: string
  label: string
  // artículos ya resueltos (slice secuencial del orden actual) que van a caer en este
  // layout -- uno por caja, en el mismo orden en que LayoutFactory los consume del lado
  // del sitio público
  articles: ArticleWithID[]
}

const BOX = "border border-gray-500 rounded-sm overflow-hidden bg-gray-300"

// Una caja individual del esquema: si hay artículo con imagen en ese índice, se ve su
// miniatura; si no, queda el placeholder gris de siempre.
function ArticleBox({ article, className }: { article?: ArticleWithID; className: string }) {
  const src = article?.image?.src
  return (
    <div className={clsx(BOX, className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={article?.title || ''} className="w-full h-full object-cover" />
      ) : null}
    </div>
  )
}

// Representación esquemática de cada layout: una caja por cada nota que consume
// (articleCount), agrupadas con la misma jerarquía/proporciones relativas que el
// componente real del sitio público (ver layoutCatalog en politicaobrera-reloaded),
// mostrando la miniatura del artículo que le toca a cada posición en el orden actual.
function LayoutBoxes({ slug, articles }: { slug: string; articles: ArticleWithID[] }) {
  const at = (idx: number) => articles[idx]

  switch (slug) {
    // [0,1] par destacado + [2,3] par destacado + [4] hero full-width + [5..10] grilla 3x2
    case "hero-grid-11":
      return (
        <div className="flex flex-col gap-1 w-full">
          <div className="flex gap-1">
            <ArticleBox article={at(0)} className="h-6 w-1/2" />
            <ArticleBox article={at(1)} className="h-6 w-1/2" />
          </div>
          <div className="flex gap-1">
            <ArticleBox article={at(2)} className="h-6 w-1/2" />
            <ArticleBox article={at(3)} className="h-6 w-1/2" />
          </div>
          <ArticleBox article={at(4)} className="h-10 w-full" />
          <div className="flex gap-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <ArticleBox key={i} article={at(5 + i)} className="h-6 w-1/3" />
            ))}
          </div>
          <div className="flex gap-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <ArticleBox key={i} article={at(8 + i)} className="h-6 w-1/3" />
            ))}
          </div>
        </div>
      )
    // [0] headline grande (sin imagen, solo texto) + [1,2,3] trío en fila
    case "headline-trio-4":
      return (
        <div className="flex flex-col gap-1 w-full">
          <div className={clsx(BOX, "h-8 w-full flex items-center justify-center text-[10px] text-gray-500 px-1 text-center")}>
            {at(0)?.title || ''}
          </div>
          <div className="flex gap-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <ArticleBox key={i} article={at(1 + i)} className="h-6 w-1/3" />
            ))}
          </div>
        </div>
      )
    // [0,1] dúo destacado + [2..6] tira de 5
    case "duo-strip-7":
      return (
        <div className="flex flex-col gap-1 w-full">
          <div className="flex gap-1">
            <ArticleBox article={at(0)} className="h-8 w-1/2" />
            <ArticleBox article={at(1)} className="h-8 w-1/2" />
          </div>
          <div className="flex gap-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <ArticleBox key={i} article={at(2 + i)} className="h-5 flex-1" />
            ))}
          </div>
        </div>
      )
    // [0,1] dos grandes arriba + [2,3,4] tres medianas abajo
    case "photo-strip-5":
      return (
        <div className="flex flex-col gap-1 w-full">
          <div className="flex gap-1">
            <ArticleBox article={at(0)} className="h-7 w-1/2" />
            <ArticleBox article={at(1)} className="h-7 w-1/2" />
          </div>
          <div className="flex gap-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <ArticleBox key={i} article={at(2 + i)} className="h-6 w-1/3" />
            ))}
          </div>
        </div>
      )
    // 2 columnas de 2 cards apiladas (0,2 arriba / 1,3 abajo, intercalado como en el real) + [4,5,6] tira de 3
    case "magazine-spread-6":
      return (
        <div className="flex flex-col gap-1 w-full">
          <div className="flex gap-1">
            <div className="flex flex-col gap-1 w-1/2">
              <ArticleBox article={at(0)} className="h-8 w-full" />
              <ArticleBox article={at(1)} className="h-[18px] w-full" />
            </div>
            <div className="flex flex-col gap-1 w-1/2">
              <ArticleBox article={at(2)} className="h-8 w-full" />
              <ArticleBox article={at(3)} className="h-[18px] w-full" />
            </div>
          </div>
          <div className="flex gap-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <ArticleBox key={i} article={at(4 + i)} className="h-6 w-1/3" />
            ))}
          </div>
        </div>
      )
    // [0] único, hero gigante full-bleed
    case "breaking-news-1":
      return (
        <div className="flex flex-col gap-1 w-full">
          <ArticleBox article={at(0)} className="h-14 w-full" />
        </div>
      )
    // 6 ítems en fila tipo ticker, sin imagen -- se muestra el título como referencia
    case "timeline-strip-6":
      return (
        <div className="flex flex-col gap-1 w-full">
          <div className={clsx(BOX, "h-4 w-full")} />
          <div className="flex gap-1">
            {Array.from({ length: 6 }).map((_, i) => {
              const article = at(i)
              return (
                <div
                  key={i}
                  className={clsx(BOX, "h-7 flex-1 flex items-center justify-center text-[9px] text-gray-500 px-0.5 text-center")}
                >
                  {article?.title || ''}
                </div>
              )
            })}
          </div>
        </div>
      )
    // [0] feature grande 50/50 + [1,2,3,4] grilla de 4 chicas abajo
    case "split-feature-5":
      return (
        <div className="flex flex-col gap-1 w-full">
          <ArticleBox article={at(0)} className="h-10 w-full" />
          <div className="flex gap-1">
            {Array.from({ length: 4 }).map((_, i) => (
              <ArticleBox key={i} article={at(1 + i)} className="h-6 flex-1" />
            ))}
          </div>
        </div>
      )
    // grilla simple de 48 (3 columnas, como en desktop -- el esquema no reproduce el
    // responsive real de 2/1 columnas de tablet/mobile, solo el bulk de notas)
    case "final-notes-bag-48":
      return (
        <div className="grid grid-cols-3 gap-1 w-full">
          {Array.from({ length: 48 }).map((_, i) => (
            <ArticleBox key={i} article={at(i)} className="h-6 w-full" />
          ))}
        </div>
      )
    default:
      return <ArticleBox article={at(0)} className="h-8 w-full" />
  }
}

function LayoutSchematicPreview({ slug, label, articles }: LayoutSchematicPreviewProps) {
  return (
    <div className="flex flex-col gap-1 border-2 border-gray-300 rounded-md p-2 bg-gray-50">
      <div className="text-xs font-semibold text-gray-700">{label}</div>
      <LayoutBoxes slug={slug} articles={articles} />
    </div>
  )
}

export default LayoutSchematicPreview
