import { Navigate, Routes, Route } from "react-router";

import Ranking from "./pages/Ranking";
import AuthenticatedLayout from "./layouts/AuthenticatedLayout";
import Scatter from "./pages/Scatter";
import Compare from "./pages/Compare";
import Financials from "./pages/Financials";

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/ranking" replace />} />
        <Route element={<AuthenticatedLayout />}>
          <Route path="ranking" element={<Ranking />} />
          <Route path="scatter" element={<Scatter />} />
          <Route path="compare" element={<Compare />} />
          <Route path="financials" element={<Financials />} />
          <Route path="financials/:code" element={<Financials />} />
        </Route>
      </Routes>
    </>
  );
}

export default App;
