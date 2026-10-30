import { useContext } from "react";
import { useSearchParams, NavLink, useLocation } from "react-router";
import { CompareContext } from "../contexts/CompareContext";

function SideMenu() {
  const compareContext = useContext(CompareContext);
  const [, setSearchParams] = useSearchParams();
  const location = useLocation();

  const params = new URLSearchParams();

  compareContext?.companies.forEach((company) => {
    params.append("codes", company.code);
  });

  const compareUrl =
    params.size > 0 ? `/compare?${params.toString()}` : "/compare";

  const handleRemoveCode = (removingCode: string) => {
    compareContext?.removeCode(removingCode);

    if (location.pathname !== "/compare") return;

    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("codes");

      prev
        .getAll("codes")
        .filter((code) => code !== removingCode)
        .forEach((code) => next.append("codes", code));

      return next;
    });
  };

  return (
    <>
      <p>サイドメニュー</p>
      <ul>
        <li>
          <NavLink
            to="/ranking"
            className={({ isActive }) =>
              `block px-2 py-1 text-xl ${isActive ? "bg-textbg" : ""}`
            }
          >
            ランキング
          </NavLink>
        </li>
        <li>
          <NavLink
            to="/scatter"
            className={({ isActive }) =>
              `block px-2 py-1 text-xl ${isActive ? "bg-textbg" : ""}`
            }
          >
            散布図
          </NavLink>
        </li>
        <li>
          <NavLink
            to={compareUrl}
            className={({ isActive }) =>
              `block px-2 py-1 text-xl ${isActive ? "bg-textbg" : ""}`
            }
          >
            比較
          </NavLink>
          <ul className="pl-4">
            {compareContext?.companies.map((company) => (
              <li key={company.code}>
                {company.companyName}
                <button
                  type="button"
                  className="ml-2 text-lg"
                  onClick={() => handleRemoveCode(company.code)}
                  aria-label={`${company.companyName}を比較対象から解除`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </li>
        <li>
          <NavLink
            to={"/financials"}
            className={({ isActive }) =>
              `block px-2 py-1 text-xl ${isActive ? "bg-textbg" : ""}`
            }
          >
            財務データ確認
          </NavLink>
        </li>
      </ul>
    </>
  );
}

export default SideMenu;
