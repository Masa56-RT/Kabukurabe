import { useState, useEffect, type SubmitEvent } from "react";
import { useBlocker } from "react-router";
import { authenticatedAPI } from "../lib/api";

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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");

  // blockerはisSubmittingがtrueの時だけ有効
  const blocker = useBlocker(isSubmitting);
  // blockerでアプリ内のリンクや履歴による移動をブロック
  useEffect(() => {
    if (!isSubmitting && blocker.state === "blocked") {
      blocker.reset();
    }
  }, [isSubmitting, blocker]);

  // 再読み込み、閉じるボタン、別サイトへの移動前に確認を表示
  useEffect(() => {
    if (!isSubmitting) return

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }

    window.addEventListener("beforeunload", handleBeforeUnload)

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload)
    }
  }, [isSubmitting])

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError("");
    setSubmitSuccess("");

    const userName = formData.userName.trim();
    const email = formData.email.trim();
    if (userName === "") {
      setSubmitError("ユーザー名を入力してください。");
      return;
    }
    setIsSubmitting(true);

    const createUser = async () => {
      try {
        const { data, response } = await authenticatedAPI.POST(
          "/api/v1/users",
          {
            body: {
              role: formData.role,
              userName,
              email,
            },
          },
        );

        if (data !== undefined && data.status === "succeeded") {
          setSubmitSuccess(
            `${data.userName}さんを登録しました。招待メールを確認してください。`,
          );
          return;
        }

        throw new Error(`ユーザー登録に失敗しました。${response.status}`);
      } catch (error: unknown) {
        setSubmitError(
          error instanceof Error
            ? error.message
            : "ユーザー登録で予期せぬエラーが発生しました。",
        );
      } finally {
        setIsSubmitting(false);
      }
    };

    createUser();
  };

  return (
    <>
      <div className="flex flex-col">
        <h1 className="text-3xl mt-30 mb-12 mx-auto">ユーザー登録</h1>
        <form
          className="mx-auto max-w-120 w-full flex flex-col gap-15"
          onSubmit={handleSubmit}
        >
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
              required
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
              required
            />
          </div>
          <button
            type="submit"
            className="px-8 py-2 my-8 self-center text-xl text-white bg-primary
              rounded-sm hover:opacity-60 cursor-pointer"
            disabled={isSubmitting}
          >
            {isSubmitting ? "登録中..." : "登録"}
          </button>
          {isSubmitting && (
            <p role="status">
              登録中です。完了するまでこの画面でお待ちください。
            </p>
          )}
          {submitSuccess && <p role="status">{submitSuccess}</p>}
          {submitError && <p role="alert">{submitError}</p>}
        </form>
      </div>
    </>
  );
}

export default UserCreate;
