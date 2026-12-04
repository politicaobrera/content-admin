import { PublicationType } from "./publication"
import { ArticleType } from "./article"
import { ChapterType } from "./chapter"

export enum IssueStatus {
  Draft = "draft",
  Published = "published",
}

export type IssueType = {
  _id: string
  publicationId: string | Pick<PublicationType, "_id" | "name" | "slug">
  number: number
  description?: string
  publishDate?: string
  coverImage?: {
    src: string
    caption?: string
  }
  headerKicker?: string
  headerSubtitle?: string
  pdfUrl?: string
  articles?: Partial<ArticleType>[]
  // ver comentario en content-server/src/models/issue.model.ts: distinto de `articles`,
  // para texto transcripto de un facsímil sin flujo editorial propio detrás
  chapters?: ChapterType[]
  status: IssueStatus
  createdAt?: string
  updatedAt?: string
}
