import { useState, useEffect } from "react";
import { useSearchParams } from "react-router";
import { authenticatedAPI } from "../lib/api";
import type { components } from "../types/api";

type CompareResponse = components["schemas"]["CompareResponse"];

const getCompareData = async (codes: string[]): Promise<CompareResponse> => {
  const { data, response } = await authenticatedAPI.GET("/api/v1/comparison", {
    params: {
      query: {
        codes,
      },
    },
  });
  if (data !== undefined) {
    return data;
  }

  throw new Error(`比較データの取得に失敗しました（${response.status}）`);
};

function Compare() {
  const [compareData, setCompareData] = useState<CompareResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();

  const codesParam = searchParams.getAll("codes");

  useEffect(() => {
    const codes = searchParams.getAll("codes");
    if (codes.length === 0) return

    let isCancelled = false;

    const loadCompareData = async () => {
      setIsLoading(true);
      setLoadError("");

      try {
        const result = await getCompareData(codes);

        if (!isCancelled) {
          setCompareData(result);
        }
      } catch (error: unknown) {
        if (!isCancelled) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "比較データ取得で予期せぬエラーが発生しました。",
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadCompareData();

    return () => {
      isCancelled = true;
    };
  }, [searchParams]);

  if (codesParam.length === 0) {
    return <p>比較する会社を選択してください。</p>
  }

  if (isLoading) {
    return <p>読み込み中です...</p>;
  }

  if (loadError) {
    return <p role="alert">{loadError}</p>;
  }

  return (
    <>
      <h1>比較画面</h1>
      <p>{compareData?.asOfDate && compareData.asOfDate}</p>
    </>
  );
}

export default Compare;
