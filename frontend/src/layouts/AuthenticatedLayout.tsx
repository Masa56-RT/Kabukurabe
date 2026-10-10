import { Outlet } from "react-router"
import SideMenu from "../components/SideMenu"

function AuthenticatedLayout() {
    return (
        <>
        <div className="flex">
            <aside>
                <SideMenu />
            </aside>
            <main>
                <Outlet />
            </main>
        </div>
        </>
    )
}

export default AuthenticatedLayout