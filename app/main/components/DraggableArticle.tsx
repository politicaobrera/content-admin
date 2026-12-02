'use client'

import { ArticleWithID } from "@/app/main/context/PortadaDraftContext";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import ImageThumb from "../../components/image/ImageThumb";

interface DraggableArticleProps {
  article: ArticleWithID
  idx: number
  showIndex?: boolean
  onContextMenu?: (e: React.MouseEvent) => void
}

function DraggableArticle({ article, idx, showIndex = true, onContextMenu }: DraggableArticleProps) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: article.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    onContextMenu?.(e);
  };

  return (
    <div
      style={style}
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onContextMenu={handleContextMenu}
      className="
        relative
        bg-white
        rounded-md
        shadow-md
        text-slate-950
        border-solid
        border-2
        flex
        min-w-0
        border-black
        my-1
      "
    >
      {showIndex && (
        <div 
          className={clsx(`
            font-bold
            text-4xl
            w-10
            flex
            flex-shrink-0
            justify-center
            items-center
          `)}
        >
          {idx +1}
        </div>
      )}
      <ImageThumb image={article.image}/>
      <div
        className="
          font-bold
          text-md
          pl-2
          py-5
          break-words
          overflow-hidden
          w-full
          min-w-0
        "
        style={article.section && {backgroundColor: article.section?.style?.backgroundColor ?? 'white', color: article.section?.style?.color ?? 'black'}}
      >
        {article.title}
      </div>
      <div className="absolute bottom-0 right-0 bg-white text-black p-1">
        {article.articleId}
      </div>
    </div>
  );
}

export default DraggableArticle;