import { useState, type SubmitEvent } from "react";
import { useNavigate } from "react-router";

import logo from "../assets/kabukurabe_logotitle.png";
import { authenticatedAPI } from "../lib/api";

type LoginFormData = {
  email: string;
  password: string;
};

function Login() {
  const [formData, setFormData] = useState<LoginFormData>({
    email: "",
    password: "",
  });
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError("");
    setSubmitError("");

    if (formData.email.trim() === "" || formData.password === "") {
      setFormError("メールアドレスまたはパスワードを入力してください。");
      return;
    }
    setIsSubmitting(true);

    const login = async () => {
      try {
        const { data, response } = await authenticatedAPI.POST(
          "/api/v1/auth/login",
          {
            body: {
              email: formData.email.trim(),
              password: formData.password,
            },
          },
        );

        if (data !== undefined) {
          if (data.status === "authenticated") {
            navigate("/ranking", { replace: true });
            return;
          } else if (data.status === "new_password_required") {
            navigate("/password/initial", { replace: true });
            return;
          }
        }

        throw new Error(`ログインに失敗しました。${response.status}`);
      } catch (e: unknown) {
        setSubmitError(
          e instanceof Error
            ? e.message
            : "ログイン処理で予期せぬエラーが発生しました。",
        );
      } finally {
        setIsSubmitting(false);
      }
    };

    login();
  };

  return (
    <div className="flex max-w-360 mx-auto min-h-dvh px-8">
      <section className="flex w-1/2 items-center justify-center p-8">
        <img src={logo} alt="株くらべ" className="w-full max-w-lg h-auto" />
      </section>
      <section className="flex w-1/2 items-center justify-center p-8">
        <div className="w-full max-w-md">
          <h1 className="text-center mb-20 text-3xl">ログイン</h1>
          <form className="flex flex-col gap-14" onSubmit={handleSubmit}>
            <div>
              <label className="text-xs" htmlFor="email">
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
                value={formData.email}
                disabled={isSubmitting}
              />
            </div>
            <div>
              <label className="text-xs" htmlFor="password">
                パスワード：
              </label>
              <input
                type="password"
                id="password"
                className="p-2 border border-line w-full rounded-sm bg-textbg"
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    password: e.target.value,
                  }))
                }
                value={formData.password}
                disabled={isSubmitting}
              />
            </div>
            <button
              type="submit"
              className="px-8 py-2 my-8 self-center text-xl text-white bg-primary
                    rounded-sm hover:opacity-60 cursor-pointer"
              disabled={isSubmitting}
            >
              {isSubmitting ? "ログイン中..." : "ログイン"}
            </button>
            {formError && <p role="alert">{formError}</p>}
            {submitError && <p role="alert">{submitError}</p>}
          </form>
        </div>
      </section>
    </div>
  );
}

export default Login;
