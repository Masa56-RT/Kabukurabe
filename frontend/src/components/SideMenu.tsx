import { useState, useContext } from "react";
import {
  useSearchParams,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router";
import { CompareContext } from "../contexts/CompareContext";

import logo from "../assets/kabukurabe_logotitle.png";
import { authenticatedAPI } from "../lib/api";

type SideMenuProps = {
  role: "admin" | "general";
};

function SideMenu({ role }: SideMenuProps) {
  const compareContext = useContext(CompareContext);
  const [, setSearchParams] = useSearchParams();
  const location = useLocation();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const navigate = useNavigate();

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

  const handleLogout = () => {
    if (isLoggingOut) return;
    setLogoutError("");

    setIsLoggingOut(true);
    const logout = async () => {
      try {
        const { data, response } = await authenticatedAPI.POST(
          "/api/v1/auth/logout",
        );

        if (data !== undefined && data.status === "logged_out") {
          navigate("/login", { replace: true });
          return;
        }

        throw new Error(`ログアウトに失敗しました。 ${response.status}`);
      } catch (e: unknown) {
        setLogoutError(
          e instanceof Error
            ? e.message
            : "ログアウト処理で予期せぬエラーが発生しました。",
        );
      } finally {
        setIsLoggingOut(false);
      }
    };

    logout();
  };

  return (
    <>
      <div className="pb-10">
        <img src={logo} alt="株くらべ" />
      </div>
      <div className="flex flex-col flex-1 justify-between">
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
        <ul>
          {role === "admin" && (
            <>
              <li>
                <NavLink
                  to="admin/import"
                  className={({ isActive }) =>
                    `block px-2 py-1 text-xl ${isActive ? "bg-textbg" : ""}`
                  }
                >
                  データインポート
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/admin/users"
                  className={({ isActive }) =>
                    `block px-2 py-1 text-xl ${isActive ? "bg-textbg" : ""}`
                  }
                >
                  ユーザー登録
                </NavLink>
              </li>
            </>
          )}
          <li>
            <NavLink
              to={"/password/change"}
              className={({ isActive }) =>
                `block px-2 py-1 text-xl ${isActive ? "bg-textbg" : ""}`
              }
            >
              パスワード変更
            </NavLink>
          </li>
          <li>
            <NavLink
              to={"/profile"}
              className={({ isActive }) =>
                `block px-2 py-1 text-xl ${isActive ? "bg-textbg" : ""}`
              }
            >
              ユーザー名変更
            </NavLink>
          </li>
          <li>
            <button
              type="button"
              className="px-2 py-1 text-xl cursor-pointer
                disabled:opacity-60 disabled:cursor-not-allowed"
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? "ログアウト中..." : "ログアウト"}
            </button>
          </li>
          {logoutError && (
            <li className="px-2">
              <p role="alert">{logoutError}</p>
            </li>
          )}
        </ul>
      </div>
    </>
  );
}

export default SideMenu;
