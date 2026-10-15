import { Outlet } from "react-router"
import SideMenu from "../components/SideMenu"

function AuthenticatedLayout() {
    return (
        <>
        <div className="flex max-w-360 mx-auto">
            <aside className="w-55 border-r border-line">
                <SideMenu />
            </aside>
            <main className="min-w-0 flex-1 px-12 min-h-dvh">
                <Outlet />
            </main>
        </div>
        </>
    )
}

export default AuthenticatedLayout