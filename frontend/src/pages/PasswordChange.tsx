import { useState, type SubmitEvent } from "react";
import { useNavigate } from "react-router";

import { authenticatedAPI } from "../lib/api";

type PasswordChangeProps = {
  mode: "initial" | "normal";
};
type PasswordChangeFormData = {
  currentPassword: string;
  newPassword: string;
  newPasswordConfirm: string;
};

function PasswordChange({ mode }: PasswordChangeProps) {
  const [formData, setFormData] = useState<PasswordChangeFormData>({
    currentPassword: "",
    newPassword: "",
    newPasswordConfirm: "",
  });
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const navigate = useNavigate();

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError("");
    setSubmitError("");

    if (formData.newPassword !== formData.newPasswordConfirm) {
      setFormError(
        "新しいパスワードと新しいパスワード（確認用）が一致していません。",
      );
      return;
    }

    // 初期パスワード変更用
    const changeInitialPassword = async () => {
      try {
        const { data, response } = await authenticatedAPI.POST(
          "/api/v1/auth/password/initial",
          {
            body: {
              password: formData.newPassword,
            },
          },
        );

        if (data !== undefined && data.status === "authenticated") {
          navigate("/ranking", { replace: true });
          return;
        }

        throw new Error(`パスワード変更に失敗しました。${response.status}`);
      } catch (e) {
        setSubmitError(
          e instanceof Error
            ? e.message
            : "パスワード変更で予期せぬエラーが発生しました。",
        );
      } finally {
        setIsSubmitting(false);
      }
    };

    // 通常のパスワード変更用
    const changePassword = () => {
      return;
    };

    // モードによって使う関数を変える
    if (mode === "initial") {
      setIsSubmitting(true);
      changeInitialPassword();
    } else {
      changePassword();
    }
  };

  return (
    <section className="flex flex-col w-full p-8">
      <h1 className="text-3xl mx-auto mb-15">
        {mode === "normal" ? "パスワード変更" : "初期パスワード変更"}
      </h1>
      <dl className="mx-auto max-w-120 w-full flex flex-col mb-12">
        <dt className="text-xs">ユーザー名：</dt>
        <dd className="p-2">ユーザー名を表示</dd>
      </dl>
      <form
        className="mx-auto max-w-120 w-full flex flex-col gap-12"
        onSubmit={handleSubmit}
      >
        {mode === "normal" && (
          <div>
            <label htmlFor="currentPassword" className="text-xs">
              現在のパスワード：
            </label>
            <input
              type="password"
              id="currentPassword"
              className="p-2 border border-line w-full rounded-sm bg-textbg"
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  currentPassword: e.target.value,
                }))
              }
              value={formData.currentPassword}
              disabled={isSubmitting}
            />
          </div>
        )}
        <div>
          <label htmlFor="newPassword" className="text-xs">
            新しいパスワード：
          </label>
          <input
            type="password"
            id="newPassword"
            className="p-2 border border-line w-full rounded-sm bg-textbg"
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                newPassword: e.target.value,
              }))
            }
            value={formData.newPassword}
            disabled={isSubmitting}
            required
          />
        </div>
        <div>
          <label htmlFor="newPasswordConfirm" className="text-xs">
            新しいパスワード（確認用）：
          </label>
          <input
            type="password"
            id="newPasswordConfirm"
            className="p-2 border border-line w-full rounded-sm bg-textbg"
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                newPasswordConfirm: e.target.value,
              }))
            }
            value={formData.newPasswordConfirm}
            disabled={isSubmitting}
            required
          />
        </div>
        <button
          type="submit"
          className="px-8 py-2 my-8 self-center text-xl text-white bg-primary
              rounded-sm hover:opacity-60 cursor-pointer"
          disabled={isSubmitting}
        >
          {isSubmitting ? "変更中..." : "変更"}
        </button>
        {submitSuccess && <p>{submitSuccess}</p>}
        {formError && <p role="alert">{formError}</p>}
        {submitError && <p role="alert">{submitError}</p>}
      </form>
    </section>
  );
}

export default PasswordChange;
