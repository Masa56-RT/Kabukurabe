import { useState, useEffect, useRef, useContext } from "react";
import { useSearchParams } from "react-router";
import { authenticatedAPI } from "../lib/api";
import type { components } from "../types/api";
import { formatAsOfDate } from "../utils/date";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";
import { CompareContext } from "../contexts/CompareContext";

type CompareResponse = components["schemas"]["CompareResponse"];
type CompareItem = components["schemas"]["CompareItem"];
type RadarRow = {
  subject: string;
  [key: string]: string | number;
};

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

const scoreItems = [
  { key: "profitabilityScore", label: "収益性" },
  { key: "growthScore", label: "成長性" },
  { key: "safetyScore", label: "安全性" },
  { key: "valuationScore", label: "割安性" },
] as const;

function Compare() {
  const [compareData, setCompareData] = useState<CompareResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const cacheRef = useRef<{
    companies: Map<string, CompareItem>;
    asOfDate: CompareResponse["asOfDate"];
  }>({
    companies: new Map(),
    asOfDate: null,
  });
  const compareContext = useContext(CompareContext);
  const syncCompanies = compareContext?.syncCompanies;

  const codesParam = searchParams.getAll("codes");

  const visibleCompanies =
    compareData?.companies.filter((company) =>
      codesParam.includes(company.code),
    ) ?? [];

  const radarData = compareData
    ? scoreItems.map(({ key, label }) => {
        const row = visibleCompanies.reduce<RadarRow>(
          (acc, company) => {
            acc[company.code] = company[key];
            return acc;
          },
          { subject: label },
        );
        return row;
      })
    : [];

  useEffect(() => {
    const codes = searchParams.getAll("codes");
    if (codes.length === 0) {
      syncCompanies?.([]);
      return;
    }

    let isCancelled = false;

    const loadCompareData = async () => {
      setLoadError("");

      try {
        if (codes.length > 3) {
          throw new Error("比較する会社は3件までです。");
        }

        if (codes.length !== new Set(codes).size) {
          throw new Error("同じ会社が選択されています。");
        }

        const cache = cacheRef.current;
        const missingCodes = codes.filter((code) => !cache.companies.has(code));

        if (missingCodes.length > 0) {
          setIsLoading(true);
          const result = await getCompareData(missingCodes);
          if (isCancelled) return;

          result.companies.forEach((company) => {
            cache.companies.set(company.code, company);
          });
          cache.asOfDate = result.asOfDate;
        }

        if (!isCancelled) {
          const companies = codes.map((code) => {
            const company = cache.companies.get(code);

            if (!company) {
              throw new Error("比較データを取得できませんでした。");
            }

            return company;
          });

          setCompareData({
            asOfDate: cache.asOfDate,
            companies,
          });

          syncCompanies?.(
            companies.map(({ code, companyName }) => ({
              code,
              companyName,
            })),
          );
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
  }, [searchParams, syncCompanies]);

  const handleDeselect = (deselectCode: string) => {
    compareContext?.removeCode(deselectCode);

    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("codes");

      prev
        .getAll("codes")
        .filter((code) => code !== deselectCode)
        .forEach((code) => next.append("codes", code));

      return next;
    });
  };

  const getCompanyColor = (code: string) => {
    const color = compareContext?.companies.find(
      (campany) => campany.code === code,
    )?.color;

    return color ? `var(--color-chart-${color})` : "#666666";
  };

  if (codesParam.length === 0) {
    return <p>比較する会社を選択してください。</p>;
  }

  if (isLoading && !compareData) {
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

      <div className="flex items-start gap-8">
        {/* レーダーチャート */}
        <section className="min-w-0 flex-1">
          <div className="h-[calc(100dvh-84px)] max-h-170">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid />

                <PolarAngleAxis dataKey="subject" tickSize={24} />

                <PolarRadiusAxis domain={[0, 100]} angle={90} />

                {compareData &&
                  visibleCompanies.map((company) => (
                    <Radar
                      key={company.companyId}
                      name={company.companyName}
                      dataKey={company.code}
                      fill="none"
                      stroke={getCompanyColor(company.code)}
                    />
                  ))}
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 比較データ */}
        <section className="border border-line p-6 shrink-0">
          {compareData &&
            visibleCompanies.map((company) => (
              <div
                key={company.companyId}
                className="flex flex-col gap-3 mb-10"
              >
                <div className="flex justify-start gap-3">
                  <h2
                    className="text-xl"
                    style={{ color: getCompanyColor(company.code) }}
                  >
                    {company.companyName}
                  </h2>
                  <button
                    type="button"
                    className="text-xs px-2 bg-textbg border border-line rounded-xs"
                    onClick={() => handleDeselect(company.code)}
                  >
                    選択解除
                  </button>
                </div>
                <p>総合：{company.totalScore}</p>
                <ul className="grid grid-cols-2 gap-3">
                  <li>収益性：{company.profitabilityScore}</li>
                  <li>成長性：{company.growthScore}</li>
                  <li>安全性：{company.safetyScore}</li>
                  <li>割安性：{company.valuationScore}</li>
                </ul>
                <p>時価総額：{company.marketCap / 10 ** 8}億円</p>
              </div>
            ))}
        </section>
      </div>
    </>
  );
}

export default Compare;
