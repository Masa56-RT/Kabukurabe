import { useState, useEffect } from "react";
import type { components } from "../types/api";
import { authenticatedAPI } from "../lib/api";

type RankingResponse = components["schemas"]["RankingResponse"];

const getRankingData = async (): Promise<RankingResponse> => {
  const { data, response } = await authenticatedAPI.GET("/api/v1/rankings", {
    params: {
      query: {
        sort: "total_score",
        order: "desc",
        page: 1,
      },
    },
  });
  if (data !== undefined) {
    return data;
  }

  throw new Error(`ランキングの取得に失敗しました（${response.status}）`);
};

function Ranking() {
  const [rankingData, setRankingData] = useState<RankingResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let isCancelled = false;

    const loadRankingData = async () => {
      try {
        const result = await getRankingData();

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
  }, []);

  if (isLoading) {
    return <p>読み込み中です...</p>;
  }

  if (loadError) {
    return <p role="alert">{loadError}</p>;
  }

  return (
    <>
      <h1>ランキング</h1>
      <p>{rankingData?.totalItems}件取得しました。</p>
    </>
  );
}

export default Ranking;
