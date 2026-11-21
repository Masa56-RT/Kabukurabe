import {
  isRouteErrorResponse,
  Link,
  useRouteError,
} from "react-router";

function RouteError() {
  const error = useRouteError();

  const isForbidden =
    isRouteErrorResponse(error) && error.status === 403;

  return (
    <section className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8">
      <h1>
        {isForbidden ? "アクセス権限がありません" : "エラーが発生しました"}
      </h1>

      <p>
        {isForbidden
          ? "この画面は管理者のみ利用できます。"
          : "時間をおいて、再度お試しください。"}
      </p>

      <Link to="/ranking" className="text-blue-600 underline">
        ランキングへ戻る
      </Link>
    </section>
  );
}

export default RouteError;