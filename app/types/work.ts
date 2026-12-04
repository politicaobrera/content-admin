import { AuthorType } from "./author"
import { TagType } from "./tag"
import { ChapterType } from "./chapter"

export type WorkKind = "libro" | "carta" | "ensayo" | "manuscrito" | "articulo" | "otro"

// alias histórico -- el shape real vive en chapter.ts, compartido con Issue.chapters
export type WorkChapterType = ChapterType

export type WorkType = {
  _id: string
  title: string
  slug: string
  authors: AuthorType[]
  year?: string
  kind: WorkKind
  description?: string
  pdfUrl?: string
  chapters: WorkChapterType[]
  tags: TagType[]
  sourceUrl: string
  sourceLabel: string
  license: "dominio-publico" | "cc-by" | "cc-by-sa"
  lastModifiedBy?: string
  createdAt: string
}
