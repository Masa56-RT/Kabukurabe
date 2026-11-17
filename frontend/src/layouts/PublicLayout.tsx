import { Outlet } from "react-router";
import logo from "../assets/kabukurabe_logotitle.png";

function PublicLayout() {
  return (
      <div className="flex max-w-360 mx-auto min-h-dvh px-8">
        <section className="flex w-1/2 items-center justify-center p-8">
          <img src={logo} alt="株くらべ" className="w-full max-w-lg h-auto" />
        </section>
        <div className="flex w-1/2 items-center justify-center">
          <Outlet />
        </div>
      </div>
  );
}

export default PublicLayout;
