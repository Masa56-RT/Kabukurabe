import { useState, useEffect, useContext } from "react";
import { useSearchParams } from "react-router";
import type { components } from "../types/api";
import { authenticatedAPI } from "../lib/api";
import { formatAsOfDate } from "../utils/date";
import { CompareContext } from "../contexts/CompareContext";

type RankingResponse = components["schemas"]["RankingResponse"];
type SortType =
  | "total_score"
  | "profitability_score"
  | "growth_score"
  | "safety_score"
  | "valuation_score";
type OrderType = "desc" | "asc";

const getRankingData = async (
  sort: SortType = "total_score",
  order: OrderType = "desc",
  page: number = 1,
): Promise<RankingResponse> => {
  const { data, response } = await authenticatedAPI.GET("/api/v1/rankings", {
    params: {
      query: {
        sort,
        order,
        page,
      },
    },
  });
  if (data !== undefined) {
    return data;
  }

  throw new Error(`ランキングの取得に失敗しました（${response.status}）`);
};

const isSortType = (value: string | null): value is SortType => {
  return (
    value === "total_score" ||
    value === "profitability_score" ||
    value === "growth_score" ||
    value === "safety_score" ||
    value === "valuation_score"
  );
};

function Ranking() {
  const [rankingData, setRankingData] = useState<RankingResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const compareContext = useContext(CompareContext);

  const sortParam = searchParams.get("sort");
  const currentSort = isSortType(sortParam) ? sortParam : "total_score";

  const orderParam = searchParams.get("order");
  const currentOrder =
    orderParam === "desc" || orderParam === "asc" ? orderParam : "desc";
  const pageParam = searchParams.get("page") ?? "1";
  const pageNumber = Number(pageParam);
  const currentPage =
    /^[1-9]\d*$/.test(pageParam) && Number.isSafeInteger(pageNumber)
      ? pageNumber
      : 1;

  useEffect(() => {
    let isCancelled = false;

    const loadRankingData = async () => {
      setIsLoading(true);
      setLoadError("");

      try {
        const result = await getRankingData(
          currentSort,
          currentOrder,
          currentPage,
        );

        if (!isCancelled) {
          setRankingData(result);
        }
      } catch (error: unknown) {
        if (!isCancelled) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "ランキングデータ取得で予期せぬエラーが発生しました。",
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadRankingData();

    return () => {
      isCancelled = true;
    };
  }, [currentSort, currentOrder, currentPage]);

  const createSearchButton = (scoreName: string, sort: SortType) => {
    return (
      <button
        type="button"
        onClick={() => handleSortChange(sort)}
        className="cursor-pointer"
      >
        {scoreName}
        {currentSort === sort && (
          <span className="text-primary pl-1">
            {currentOrder === "desc" ? "▼" : "▲"}
          </span>
        )}
      </button>
    );
  };

  const handleSortChange = (sort: SortType) => {
    const nextOrder =
      currentSort === sort && currentOrder === "desc" ? "asc" : "desc";

    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("sort", sort);
      next.set("order", nextOrder);
      next.set("page", "1");
      return next;
    });
  };

  const pageNumbers = rankingData
    ? [-2, -1, 0, 1, 2]
        .map((offset) => rankingData.page + offset)
        .filter((page) => page >= 1 && page <= rankingData.totalPages)
    : [];

  const handlePageChange = (page: number) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("sort", currentSort);
      next.set("order", currentOrder);
      next.set("page", String(page));
      return next;
    });
  };

  if (isLoading) {
    return <p>読み込み中です...</p>;
  }

  if (loadError) {
    return <p role="alert">{loadError}</p>;
  }

  return (
    <>
      <section className="flex justify-between items-center py-6 mt-2">
        <h1>ランキング</h1>
        {rankingData?.asOfDate && (
          <p className="text-xs">
            最新の決算データと{formatAsOfDate(rankingData.asOfDate)}
            時点の市場データをもとに算出
          </p>
        )}
      </section>

      <section className="flex-1">
        <table
          className="
            w-full border-collapse
            [&_th]:border [&_th]:p-2 [&_th]:text-center
            [&_td]:border [&_td]:p-2 [&_td]:text-center
            [&_th]:border-line [&_td]:border-line
          "
        >
          <thead>
            <tr>
              <th scope="col">順位</th>
              <th scope="col">コード</th>
              <th scope="col">銘柄名</th>
              <th scope="col">{createSearchButton("総合", "total_score")}</th>
              <th scope="col">
                {createSearchButton("収益性", "profitability_score")}
              </th>
              <th scope="col">
                {createSearchButton("成長性", "growth_score")}
              </th>
              <th scope="col">
                {createSearchButton("安全性", "safety_score")}
              </th>
              <th scope="col">
                {createSearchButton("割安性", "valuation_score")}
              </th>
              <th scope="col">時価総額</th>
              <th scope="col">詳細</th>
              <th scope="col">比較に追加</th>
            </tr>
          </thead>
          {/* ここを会社数分mapで回す */}
          <tbody>
            {rankingData && rankingData.items.length > 0 ? (
              rankingData.items.map((item, index) => (
                <tr
                  key={item.companyId}
                  className={`${index % 2 === 0 ? "bg-textbg" : ""}`}
                >
                  <td>
                    {index + 1 + (rankingData.page - 1) * rankingData.pageSize}
                  </td>
                  <td>{item.code}</td>
                  <td>{item.companyName}</td>
                  <td>{item.totalScore}</td>
                  <td>{item.profitabilityScore}</td>
                  <td>{item.growthScore}</td>
                  <td>{item.safetyScore}</td>
                  <td>{item.valuationScore}</td>
                  <td>{`${item.marketCap / 10 ** 8}億円`}</td>
                  <td>詳細</td>
                  <td>
                    <button
                      type="button"
                      onClick={() => compareContext?.addCode(item.code, item.companyName)}
                      disabled={
                        !compareContext ||
                        compareContext.companies.length >= 3 ||
                        compareContext.companies.some(
                          (company) => company.code === item.code,
                        )
                      }
                      className="enabled:cursor-pointer enabled:text-blue-700 enabled:underline
                        disabled:cursor-not-allowed disabled:opacity-60 disabled:no-underline"
                    >
                      {compareContext?.companies.some(company => company.code === item.code) ? "追加済み" : "比較に追加"}
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={11}>"ランキングデータがありません。"</td>
              </tr>
            )}
          </tbody>
          {/* mapで回すのはここまで */}
        </table>
      </section>

      {/* ページネーション */}
      {rankingData && rankingData.totalPages > 0 && (
        <nav
          aria-label="ページ切り替え"
          className="flex justify-center py-8 gap-2"
        >
          {rankingData && rankingData.page > 1 && (
            <button
              type="button"
              className="w-8 h-8 rounded-lg hover:bg-textbg cursor-pointer"
              onClick={() => handlePageChange(rankingData.page - 1)}
              aria-label="前のページ"
            >
              &lt;
            </button>
          )}
          {rankingData && rankingData.page - 3 > 0 && (
            <span className="pt-1">&hellip;</span>
          )}

          {pageNumbers.map((page) => (
            <button
              key={page}
              type="button"
              className={`w-8 h-8 rounded-lg ${
                page === rankingData.page
                  ? "border border-line bg-textbg "
                  : "cursor-pointer hover:bg-textbg"
              }`}
              onClick={() => handlePageChange(page)}
              aria-current={page === rankingData.page ? "page" : undefined}
              disabled={page === rankingData.page}
            >
              {page}
            </button>
          ))}

          {rankingData && rankingData.page + 3 <= rankingData.totalPages && (
            <span className="pt-1">&hellip;</span>
          )}
          {rankingData && rankingData.page < rankingData.totalPages && (
            <button
              type="button"
              className="w-8 h-8 rounded-lg hover:bg-textbg cursor-pointer"
              onClick={() => handlePageChange(rankingData.page + 1)}
              aria-label="次のページ"
            >
              &gt;
            </button>
          )}
        </nav>
      )}
    </>
  );
}

export default Ranking;
