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
      <div className="flex-1 min-w-0 md:ml-40">
        {children}
      </div>
    </main>
  )
}

export default Sidebar