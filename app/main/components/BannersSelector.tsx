'use client'

import { useState } from "react";
import { toast } from "react-hot-toast"
import { DndContext, closestCenter } from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable"
import { BannerType } from "@/app/types/sitepage"
import usePortada from "../hooks/usePortada";
import Button from "@/app/components/Button";
import Banner from "./Banner";
import SortableBannerItem from "./SortableBannerItem";
import Separator from "@/app/components/layout/Separator";

interface BannersSelectorProps {
  id: string
  pageName?: string
  current: BannerType[]
}

// el orden del array es el orden real en que se apilan los banners en el sitio
// público (home.banners.map(...) en una columna) -- sin un id propio, un banner
// recién agregado (sin _id hasta guardarse) no se podría distinguir de otro para
// el drag-and-drop, así que se le asigna acá un id local estable mientras viva en
// memoria, independiente del _id que eventualmente venga del backend
let localIdCounter = 0
function createLocalId(): string {
  localIdCounter += 1
  return `local-banner-${Date.now()}-${localIdCounter}`
}

function withLocalIds(banners: BannerType[]): (BannerType & { localId: string })[] {
  return banners.map((banner) => ({ ...banner, localId: banner._id || createLocalId() }))
}

const BannersSelector = ({id, current, pageName}: BannersSelectorProps) => {
  const [currentBanners, setCurrentBanners] = useState(() => withLocalIds(current))
  const [addingBanner, setAddingBanner] = useState(false)
  const {saveBanners}= usePortada()

  const persist = (next: (BannerType & { localId: string })[]) => {
    setCurrentBanners(next)
    saveBanners(next.map(({ localId, ...banner }) => banner), id).then(result => {
      if (result.error){
        toast.error(result.error.message)
      }
      if(result.data){
        setCurrentBanners(withLocalIds(result.data.banners))
        setAddingBanner(false)
        toast.success("banner de portada actualizado correctamente")
      }
    })
  }

  const handleChangeBanner = async (banner: BannerType, localId: string) => {
    console.log("banner changed", banner)
    const alreadyAdded = currentBanners.find(i => i.localId === localId)
    const newCurrentBanners = alreadyAdded
      ? currentBanners.map(i => i.localId === localId ? { ...banner, localId } : i)
      : [...currentBanners, { ...banner, localId }]

    persist(newCurrentBanners)
  }

  const handleDeleteBanner = async (localId: string) => {
    const newCurrentBanners = currentBanners.filter(i => i.localId !== localId)
    setCurrentBanners(newCurrentBanners)
    const result = await saveBanners(newCurrentBanners.map(({ localId, ...banner }) => banner), id)
    if (result.error){
      toast.error(result.error.message)
      return
    }
    if(result.data){
      setCurrentBanners(withLocalIds(result.data.banners))
      toast.success("banner de portada eliminado correctamente")
    }
  }

  const handleDragEnd = (event: any) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = currentBanners.findIndex((i) => i.localId === active.id)
    const newIndex = currentBanners.findIndex((i) => i.localId === over.id)
    if (oldIndex === -1 || newIndex === -1) return
    persist(arrayMove(currentBanners, oldIndex, newIndex))
  }

  return (
    <div className="flex flex-col gap-3">
      <Separator heading label="Banners" />
      <p className="text-sm text-gray-500">
        El orden de esta lista es el orden en que se apilan los banners en el sitio público
        (arriba acá = primero ahí). Arrastrá del ícono ⠿ para reordenar.
      </p>
      <div className="flex flex-col gap-2">
        <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={currentBanners.map((i) => i.localId)} strategy={verticalListSortingStrategy}>
            <div className="flex flex-col gap-3 max-w-full">
              {currentBanners.map((i) => (
                <SortableBannerItem key={i.localId} id={i.localId}>
                  <Banner
                    item={i}
                    onChange={(banner) => handleChangeBanner(banner, i.localId)}
                    onDelete={() => handleDeleteBanner(i.localId)}
                    pageName={pageName}
                  />
                </SortableBannerItem>
              ))}
            </div>
          </SortableContext>
        </DndContext>
        {
          addingBanner && (
            <Banner item={null} onChange={(banner) => handleChangeBanner(banner, createLocalId())} onCancel={() => setAddingBanner(false)} pageName={pageName} />
          )
        }
      </div>
      {!addingBanner && (
        <div>
          <Button
            onClick={() => setAddingBanner(true)}
          >
            Agregar un Banner
          </Button>
        </div>
      )}
    </div>
 )
}

export default BannersSelector