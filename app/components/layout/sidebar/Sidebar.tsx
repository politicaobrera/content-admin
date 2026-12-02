import getCurrentUser from "@/app/actions/getCurrentUser"
import DesktopSidebar from "./DesktopSidebar"
import MobileFooter from "./MobileFooter"

async function Sidebar({
  children
}:{
  children:React.ReactNode
}){
  const user = await getCurrentUser()
  return (
    <main className="flex">
      {user && <>
        <DesktopSidebar currentUser={user} />
        <MobileFooter />
      </>}
      {/* flex-1 min-w-0: sin min-w-0 un hijo flex no respeta el ancho disponible y
          puede empujar todo el layout a desbordar horizontalmente si su contenido
          interno (ej. un grid ancho) pide más espacio del que hay */}
      <div className="flex-1 min-w-0">
        {children}
      </div>
    </main>
  )
}

export default Sidebar