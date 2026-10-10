import { Navigate, Routes, Route } from "react-router";

import Ranking from "./pages/Ranking";
import AuthenticatedLayout from "./layouts/AuthenticatedLayout";

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/ranking" replace />} />
        <Route element={<AuthenticatedLayout />}>
          <Route path="ranking" element={<Ranking />} />
        </Route>
      </Routes>
    </>
  );
}

export default App;
