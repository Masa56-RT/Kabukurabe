import { useState, useEffect } from "react";
import { useSearchParams } from "react-router";
import { authenticatedAPI } from "../lib/api";
import type { components } from "../types/api";
import { formatAsOfDate } from "../utils/date";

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

const colorList = [
  'text-chart-red',
  'text-chart-blue',
  'text-chart-green',
]

function Compare() {
  const [compareData, setCompareData] = useState<CompareResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();

  const codesParam = searchParams.getAll("codes");

  useEffect(() => {
    const codes = searchParams.getAll("codes");
    if (codes.length === 0) return;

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
    return <p>比較する会社を選択してください。</p>;
  }

  if (isLoading) {
    return <p>読み込み中です...</p>;
  }

  if (loadError) {
    return <p role="alert">{loadError}</p>;
  }

  return (
    <>
      <section className="flex justify-between items-center py-6 mt-2">
        <h1>比較画面</h1>
        {compareData?.asOfDate && (
          <p className="text-xs">
            最新の決算データと{formatAsOfDate(compareData.asOfDate)}
            時点の市場データをもとに算出
          </p>
        )}
      </section>

      <div className="flex">
        {/* レーダーチャート */}
        <section></section>
        {/* 比較データ */}
        <section className="border border-line p-6">
          {compareData && compareData.companies.map((company, index) => (
            <div key={company.companyId} className="flex flex-col gap-3 mb-10">
              <div className="flex justify-start gap-3">
                <h2 className={`text-xl ${colorList[index]}`}>{company.companyName}</h2>
                <button type="button" className="text-xs px-2 bg-textbg border border-line rounded-xs">選択解除</button>
              </div>
              <p>総合：{company.totalScore}</p>
              <ul className="grid grid-cols-2 gap-3">
                <li>収益性：{company.profitabilityScore}</li>
                <li>成長性：{company.growthScore}</li>
                <li>安全性：{company.safetyScore}</li>
                <li>割安性：{company.valuationScore}</li>
              </ul>
              <p>時価総額：{company.marketCap / (10 ** 8)}億円</p>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

export default Compare;
