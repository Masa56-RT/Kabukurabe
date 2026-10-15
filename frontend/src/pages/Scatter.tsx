import { useState, useEffect } from "react";
import type { components } from "../types/api";
import { authenticatedAPI } from "../lib/api";
import { formatAsOfDate } from "../utils/date";

type ScatterResponse = components["schemas"]["ScatterResponse"];

const getScatterData = async (): Promise<ScatterResponse> => {
  const { data, response } = await authenticatedAPI.GET("/api/v1/scatter");

  if (data !== undefined) {
    return data;
  }

  throw new Error(`散布図データの取得に失敗しました（${response.status}）`);
};

function Scatter() {
  const [scatterData, setScatterData] = useState<ScatterResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let isCancelled = false;

    const loadScatterData = async () => {
      setIsLoading(true);
      setLoadError("");

      try {
        const result = await getScatterData();

        if (!isCancelled) {
          setScatterData(result);
        }
      } catch (error: unknown) {
        if (!isCancelled) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "散布図データ取得で予期せぬエラーが発生しました。",
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadScatterData();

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
      <h1>散布図</h1>
      <p>{scatterData?.asOfDate && formatAsOfDate(scatterData?.asOfDate)}</p>
    </>
  );
}

export default Scatter;
