// Compartido entre Work.chapters e Issue.chapters (ver content-server/src/models/work.model.ts,
// ChapterSchema exportado y reusado en issue.model.ts). author/publishDate son opcionales
// porque Work no los necesita (la atribución/fecha ya está a nivel de la obra entera),
// pero un número de revista digitalizado sí puede traer una nota distinta por autor y
// fecha dentro del mismo número.
export type ChapterType = {
  title: string
  slug: string
  content: string
  order: number
  author?: string
  publishDate?: string
}
