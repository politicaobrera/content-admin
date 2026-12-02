'use client'

import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

interface SortableBannerItemProps {
  id: string
  children: React.ReactNode
}

// Banner es un form completo (inputs, botones de editar/eliminar/subir imagen), así
// que a diferencia de DraggableLayout no se puede poner {...listeners} sobre todo el
// bloque -- interferiría con esos clicks. El agarre queda en un ícono dedicado (⠿) a
// un costado, y solo ese nodo recibe los listeners de drag.
function SortableBannerItem({ id, children }: SortableBannerItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-start gap-2 ${isDragging ? 'opacity-50' : ''}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-2xl text-gray-500 px-1 py-2 select-none touch-none"
        aria-label="Arrastrar para reordenar"
      >
        ⠿
      </button>
      <div className="flex-1 min-w-0">
        {children}
      </div>
    </div>
  )
}

export default SortableBannerItem
