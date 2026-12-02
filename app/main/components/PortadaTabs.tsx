'use client'

import Tabs from "@/app/components/layout/Tabs"

interface PortadaTabsProps {
  articlesTab: React.ReactNode
  layoutsTab: React.ReactNode
  extrasTab: React.ReactNode
}

const PortadaTabs = ({ articlesTab, layoutsTab, extrasTab }: PortadaTabsProps) => {
  return (
    <Tabs
      tabs={[
        { id: "articulos", label: "Artículos", content: articlesTab },
        { id: "diseno", label: "Diseño de portada", content: layoutsTab },
        { id: "extras", label: "Banners y videos", content: extrasTab },
      ]}
    />
  )
}

export default PortadaTabs
