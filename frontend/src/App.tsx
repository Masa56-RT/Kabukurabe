import {
  createBrowserRouter,
  createRoutesFromElements,
  Navigate,
  Route,
  RouterProvider,
} from "react-router";

import Ranking from "./pages/Ranking";
import AuthenticatedLayout from "./layouts/AuthenticatedLayout";
import Scatter from "./pages/Scatter";
import Compare from "./pages/Compare";
import Financials from "./pages/Financials";
import UserCreate from "./pages/UserCreate";
import Login from "./pages/Login";
import PasswordChange from "./pages/PasswordChange";
import PublicLayout from "./layouts/PublicLayout";
import { requireLogin, requireAdmin } from "./loaders/auth";
import RouteError from "./pages/RouteError";
import UserNameChange from "./pages/UserNameChange";
import DataImport from "./pages/DataImport";

// routerは再レンダリングで作り直さないよう関数の外へ置く
const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route element={<PublicLayout />}>
        <Route path="/login" element={<Login />} />
        <Route
          path="password/initial"
          element={<PasswordChange mode="initial" />}
        />
      </Route>
      <Route path="/" element={<Navigate to="/ranking" replace />} />
      <Route
        element={<AuthenticatedLayout />}
        loader={requireLogin}
        errorElement={<RouteError />}
      >
        <Route path="ranking" element={<Ranking />} />
        <Route path="scatter" element={<Scatter />} />
        <Route path="compare" element={<Compare />} />
        <Route path="financials" element={<Financials />} />
        <Route path="financials/:code" element={<Financials />} />
        <Route
          path="admin/users"
          element={<UserCreate />}
          loader={requireAdmin}
          errorElement={<RouteError />}
        />
        <Route
          path="password/change"
          element={<PasswordChange mode="normal" />}
        />
        <Route path="profile" element={<UserNameChange />} />
        <Route
          path="admin/import"
          element={<DataImport />}
          loader={requireAdmin}
          errorElement={<RouteError />}
        />
      </Route>
    </>,
  ),
);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
