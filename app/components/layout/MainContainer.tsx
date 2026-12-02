interface MainContainerProps {
  children: React.ReactNode
}

const MainContainer:React.FC<MainContainerProps> = ({children}) => {
  return (
    // DesktopSidebar ahora es `md:sticky` (dentro del flujo flex de Sidebar.tsx, no
    // `fixed`), así que ya reserva su propio espacio -- este div solo necesita tomar
    // el resto del ancho disponible, sin tener que conocer ni restar el ancho del
    // sidebar a mano (antes w-full + md:ml-[10rem] se SUMABAN en vez de restarse,
    // excediendo el ancho real en esos 10rem -- origen del overflow horizontal).
    <div
      className="
        h-auto
        w-full
        min-w-0
        mb-5
        mr-5
      "
    >
      {children}
    </div>
  )
}

export default MainContainer