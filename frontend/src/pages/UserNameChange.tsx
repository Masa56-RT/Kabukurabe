import { useState, useEffect, type SubmitEvent } from "react";
import { authenticatedAPI } from "../lib/api";
import { getErrorMessage } from "../utils/error";

function UserNameChange() {
  const [formData, setFormData] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    const getUserName = async () => {
      setIsLoading(true);
      setLoadError("");

      try {
        const { data, response } = await authenticatedAPI.GET("/api/v1/me");

        if (data === undefined) {
          throw new Error(
            `ユーザー情報を取得できませんでした。${response.status}`,
          );
        }

        if (!isCancelled) {
          setUserName(data.userName);
        }
      } catch (e: unknown) {
        if (!isCancelled) {
          setLoadError(
            getErrorMessage(
              e,
              "ユーザー名の取得で予期せぬエラーが発生しました。",
            ),
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    void getUserName();

    return () => {
      isCancelled = true;
    };
  }, []);

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError("");
    setSubmitError("");
    setSubmitSuccess("");

    const newUserName = formData.trim();
    if (newUserName === "") {
      setFormError("ユーザー名を入力してください。");
      return;
    }

    const changeUserName = async () => {
      setIsSubmitting(true);
      try {
        const { data, response } = await authenticatedAPI.PATCH("/api/v1/me", {
          body: {
            userName: newUserName,
          },
        });

        if (data === undefined) {
          throw new Error(`ユーザー名の変更に失敗しました。${response.status}`);
        }

        setUserName(data.userName);
        setSubmitSuccess("ユーザー名の変更に成功しました。");
        setFormData("");
      } catch (e: unknown) {
        setSubmitError(
          getErrorMessage(e, "ユーザー名変更で予期せぬエラーが発生しました。"),
        );
      } finally {
        setIsSubmitting(false);
      }
    };

    void changeUserName();
  };

  if (isLoading) {
    return <p>読み込み中です...</p>;
  }

  if (loadError) {
    return <p role="alert">{loadError}</p>;
  }

  return (
    <div className="flex flex-col">
      <h1 className="text-3xl mt-30 mb-12 mx-auto">ユーザー名変更</h1>
      <dl className="mx-auto max-w-120 w-full flex flex-col mb-12">
        <dt className="text-xs">現在のユーザー名：</dt>
        <dd className="p-2">{userName}</dd>
      </dl>
      <form
        className="mx-auto max-w-120 w-full flex flex-col gap-12"
        onSubmit={handleSubmit}
      >
        <div>
          <label htmlFor="userName" className="text-xs">
            新しいユーザー名：
          </label>
          <input
            type="text"
            id="userName"
            className="p-2 border border-line w-full rounded-sm bg-textbg"
            onChange={(e) => setFormData(e.target.value)}
            value={formData}
            disabled={isSubmitting}
            required
            maxLength={30}
          />
        </div>
        <div className="flex flex-col items-center">
          <button
            type="submit"
            className="px-8 py-2 my-8 self-center text-xl text-white bg-primary
              rounded-sm hover:opacity-60 cursor-pointer"
            disabled={isSubmitting}
          >
            {isSubmitting ? "変更中..." : "変更"}
          </button>
          {submitSuccess && <p role="status">{submitSuccess}</p>}
          {formError && (
            <p role="alert" className="text-red-600">
              {formError}
            </p>
          )}
          {submitError && (
            <p role="alert" className="text-red-600">
              {submitError}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}

export default UserNameChange;
