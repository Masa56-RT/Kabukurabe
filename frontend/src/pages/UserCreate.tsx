import { useState } from "react";

type Role = "general" | "admin";
type UserCreateFormData = {
  role: Role;
  userName: string;
  email: string;
};

function UserCreate() {
  const [formData, setFormData] = useState<UserCreateFormData>({
    role: "general",
    userName: "",
    email: "",
  });

  return (
    <>
      <div className="flex flex-col">
        <h1 className="text-3xl mt-30 mb-12 mx-auto">ユーザー登録</h1>
        <form className="mx-auto max-w-120 w-full flex flex-col gap-15">
          <fieldset>
            <legend className="text-xs">ロール:</legend>
            <div className="flex gap-12">
              <div>
                <label
                  htmlFor="general"
                  className="inline-flex gap-2 hover:opacity-60 hover:cursor-pointer"
                >
                  <input
                    type="radio"
                    name="role"
                    id="general"
                    value="general"
                    required
                    checked={formData.role === "general"}
                    onChange={() =>
                      setFormData((prev) => ({
                        ...prev,
                        role: "general",
                      }))
                    }
                  />
                  一般
                </label>
              </div>
              <div>
                <label
                  htmlFor="admin"
                  className="inline-flex gap-2 hover:opacity-60 hover:cursor-pointer"
                >
                  <input
                    type="radio"
                    name="role"
                    id="admin"
                    value="admin"
                    checked={formData.role === "admin"}
                    onChange={() =>
                      setFormData((prev) => ({
                        ...prev,
                        role: "admin",
                      }))
                    }
                  />
                  管理者
                </label>
              </div>
            </div>
          </fieldset>

          <div>
            <label htmlFor="userName" className="text-xs">
              ユーザー名：
            </label>
            <input
              type="text"
              id="userName"
              className="p-2 border border-line w-full rounded-sm bg-textbg"
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  userName: e.target.value,
                }))
              }
            />
          </div>

          <div>
            <label htmlFor="email" className="text-xs">
              メールアドレス：
            </label>
            <input
              type="email"
              id="email"
              className="p-2 border border-line w-full rounded-sm bg-textbg"
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  email: e.target.value,
                }))
              }
            />
          </div>
          <button
            type="button"
            className="px-8 py-2 my-8 self-center text-xl text-white bg-primary rounded-sm hover:opacity-60 cursor-pointer"
          >
            登録
          </button>
        </form>
      </div>
    </>
  );
}

export default UserCreate;
