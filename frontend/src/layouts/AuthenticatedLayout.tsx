import { Outlet, useLoaderData } from "react-router";
import SideMenu from "../components/SideMenu";
import { CompareProvider } from "../contexts/CompareProvider";
import {requireLogin} from "../loaders/auth"

function AuthenticatedLayout() {
  const user = useLoaderData<typeof requireLogin>()

  return (
    <>
      <CompareProvider>
        <div className="flex max-w-360 mx-auto">
          <aside className="flex flex-col w-55 border-r border-line">
            <SideMenu role={user.role} />
          </aside>
          <main className="min-w-0 flex-1 px-12 min-h-dvh">
            <Outlet />
          </main>
        </div>
      </CompareProvider>
    </>
  );
}

export default AuthenticatedLayout;
