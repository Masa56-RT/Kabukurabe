import { Navigate, Routes, Route } from "react-router";

import Ranking from "./pages/Ranking";
import AuthenticatedLayout from "./layouts/AuthenticatedLayout";
import Scatter from "./pages/Scatter";

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/ranking" replace />} />
        <Route element={<AuthenticatedLayout />}>
          <Route path="ranking" element={<Ranking />} />
          <Route path="scatter" element={<Scatter />} />
        </Route>
      </Routes>
    </>
  );
}

export default App;
