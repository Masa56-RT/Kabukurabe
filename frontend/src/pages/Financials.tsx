import {
  useState,
  useRef,
  useEffect,
  type SubmitEvent,
  type ChangeEvent,
  useContext,
} from "react";
import { useParams, useSearchParams, useNavigate } from "react-router";
import type { components } from "../types/api";
import { authenticatedAPI } from "../lib/api";
import { formatAsOfDate } from "../utils/date";
import { CompareContext } from "../contexts/CompareContext";

type CompaniesSearchResponse = components["schemas"]["CompaniesSearchResponse"];
type CompanyFinancialResponse =
  components["schemas"]["CompanyFinancialsResponse"];

const getSearchCompaniesData = async (
  query: string,
  signal: AbortSignal,
): Promise<CompaniesSearchResponse> => {
  const { data, response } = await authenticatedAPI.GET("/api/v1/companies", {
    params: {
      query: {
        query,
      },
    },
    signal,
  });
  if (data !== undefined) {
    return data;
  }

  throw new Error(`検索結果の取得に失敗しました。${response.status}`);
};

const getCompanyFinancialData = async (
  code: string,
  signal: AbortSignal,
  fiscalYear?: number,
): Promise<CompanyFinancialResponse> => {
  const { data, response } = await authenticatedAPI.GET(
    "/api/v1/companies/{code}/financials",
    {
      params: {
        path: {
          code,
        },
        query: {
          fiscal_year: fiscalYear,
        },
      },
      signal,
    },
  );
  if (data !== undefined) {
    return data;
  }

  throw new Error(`財務データの取得に失敗しました。${response.status}`);
};

function Financials() {
  const [formData, setFormData] = useState("");
  const [searchData, setSearchData] = useState<CompaniesSearchResponse | null>(
    null,
  );
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const searchResultRef = useRef<HTMLDialogElement>(null);
  const searchControllerRef = useRef<AbortController | null>(null);
  const [selectedCode, setSelectedCode] = useState("");
  const [financialData, setFinancialData] =
    useState<CompanyFinancialResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const { code } = useParams<{ code: string }>();
  const [yearSearchParams, setYearSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const compareContext = useContext(CompareContext);

  const fiscalYear = yearSearchParams.get("fiscal_year");

  useEffect(() => {
    if (!code) return;

    // 実行途中にアンマウント（別画面に移るなど）したときは中止
    const controller = new AbortController();

    const loadCompanyFinancialData = async () => {
      setIsLoading(true);
      setLoadError("");

      try {
        const year = fiscalYear === null ? undefined : Number(fiscalYear);

        if (
          year !== undefined &&
          (!/^[0-9]{4}$/.test(fiscalYear!) || year < 1000 || year > 9999)
        ) {
          throw new Error("会計年度を正しく指定してください。");
        }

        const result = await getCompanyFinancialData(
          code,
          controller.signal,
          year,
        );

        if (controller.signal.aborted) return;
        setFinancialData(result);
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : "財務データ取得で予期せぬエラーが発生しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void loadCompanyFinancialData();

    return () => controller.abort();
  }, [code, fiscalYear]);

  useEffect(() => {
    return () => {
      searchControllerRef.current?.abort();
    };
  }, []);

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSearching) return;

    const keyword = formData.trim();
    if (keyword === "") {
      setSearchError("会社名やコードを入力してください。");
      return;
    }
    // 実行途中にアンマウント（別画面に移るなど）したときは中止
    const controller = new AbortController();
    searchControllerRef.current = controller;

    const loadCompaniesSearchData = async () => {
      setIsSearching(true);
      setSearchError("");
      setSelectedCode("");

      try {
        const result = await getSearchCompaniesData(keyword, controller.signal);

        if (controller.signal.aborted) return;

        setSearchData(result);

        if (result.companies.length === 0) {
          setSearchError("該当する会社が見つかりませんでした。");
          setFinancialData(null);
          navigate("/financials");
          return;
        }

        if (result.companies.length === 1) {
          const company = result.companies[0];

          searchResultRef.current?.close();
          navigate(`/financials/${encodeURIComponent(company.code)}`);
          return;
        }

        searchResultRef.current?.showModal();
      } catch (error: unknown) {
        if (controller.signal.aborted) return;

        setSearchError(
          error instanceof Error
            ? error.message
            : "検索結果取得で予期せぬエラーが発生しました。",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    };

    void loadCompaniesSearchData();
  };

  const handleSelect = () => {
    if (!selectedCode) return;

    searchResultRef.current?.close();
    navigate(`/financials/${encodeURIComponent(selectedCode)}`);
  };

  const handleChangeYear = (e: ChangeEvent<HTMLSelectElement>) => {
    const year = e.target.value;
    if (year === "") return;

    setYearSearchParams({ fiscal_year: year });
  };

  return (
    <>
      <h1 className="py-6">財務データ確認</h1>
      {/* 検索ウィンドウ */}
      <form className="flex gap-2 mb-6 text-xl" onSubmit={handleSubmit}>
        <input
          type="search"
          className="w-60 px-2 py-1 border border-line rounded-sm"
          onChange={(e) => {
            setFormData(e.target.value);
          }}
          value={formData}
          maxLength={20}
        />
        <button
          type="submit"
          className="px-4 py-1  rounded-sm text-white bg-primary hover:opacity-60 cursor-pointer"
          disabled={isSearching}
        >
          {isSearching ? "検索中..." : "検索"}
        </button>
      </form>
      {searchError && <p>{searchError}</p>}

      {/* データ表示 */}
      {!code ? (
        <p>会社を検索してください。</p>
      ) : isLoading ? (
        <p>読み込み中です...</p>
      ) : loadError ? (
        <p role="alert">{loadError}</p>
      ) : financialData ? (
        <section>
          <div className="flex items-center gap-2 mb-6">
            <div className="flex items-center gap-2 text-xl">
              <label htmlFor="fiscalYear">表示する会計年度：</label>
              <select
                id="fiscalYear"
                className="w-35 px-2 py-1 border border-line rounded-sm cursor-pointer
                  disabled:cursor-not-allowed disabled:opacity-60"
                value={financialData.fiscalYear}
                onChange={handleChangeYear}
                disabled={isSearching || isLoading}
              >
                {financialData.availableFiscalYears.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            <span className="text-sm">
              （現在表示している企業の会計年度を切り替えます）
            </span>
          </div>

          <h2 className="text-xl mb-4">銘柄情報</h2>
          <ul className="mb-4 pl-4 grid grid-cols-2 gap-4 [&_li]:before:content-['•'] [&_li]:before:mr-3 [&_li]:before:text-lg">
            <li className="">
              銘柄名：{financialData.companyName}
              <button
                type="button"
                className="px-2 py-1 ml-2 rounded-sm border border-line bg-textbg
              disabled:cursor-not-allowed disabled:opacity-60 disabled:no-underline"
                onClick={() =>
                  compareContext?.addCode(
                    financialData.code,
                    financialData.companyName,
                  )
                }
                disabled={
                  !compareContext ||
                  compareContext.companies.length >= 3 ||
                  compareContext.companies.some(
                    (company) => company.code === financialData.code,
                  )
                }
              >
                {compareContext?.companies.some(
                  (company) => company.code === financialData.code,
                )
                  ? "追加済み"
                  : "比較へ追加"}
              </button>
            </li>
            <li>証券コード：{financialData.code}</li>
            <li>業種名：{financialData.industryType}</li>
            <li>
              時価総額：
              {financialData.marketCap !== null
                ? `${(financialData.marketCap / 10 ** 8).toLocaleString()}
              億円`
                : "データなし"}
            </li>
            <li>
              会計年度末日：
              {financialData && formatAsOfDate(financialData.fiscalYearEndDate)}
            </li>
          </ul>

          <h2 className="text-xl mb-4">収益性</h2>
          <ul className="mb-4 pl-4 grid grid-cols-2 gap-4 [&_li]:before:content-['•'] [&_li]:before:mr-3 [&_li]:before:text-lg">
            <li>
              ROE（自己資本利益率）：
              {financialData.roe}％
            </li>
            <li>
              営業利益率：
              {financialData.operatingMargin}％
            </li>
          </ul>

          <h2 className="text-xl mb-4">成長性</h2>
          <ul className="mb-4 pl-4 grid grid-cols-2 gap-4 [&_li]:before:content-['•'] [&_li]:before:mr-3 [&_li]:before:text-lg">
            <li>
              売上高：
              {(financialData.revenue / 10 ** 8).toLocaleString()}
              億円
            </li>
            <li>
              売上高成長率：
              {financialData.revenueGrowthRate !== null
                ? `${financialData.revenueGrowthRate}%`
                : "データなし"}
            </li>
            <li>
              営業利益：
              {(financialData.operatingProfit / 10 ** 6).toLocaleString()}
              百万円
            </li>
            <li>
              営業利益成長率：
              {financialData.operatingProfitGrowthRate !== null
                ? `${financialData.operatingProfitGrowthRate}％`
                : "データなし"}
            </li>
          </ul>

          <h2 className="text-xl mb-4">安全性</h2>
          <ul className="mb-4 pl-4 grid grid-cols-2 gap-4 [&_li]:before:content-['•'] [&_li]:before:mr-3 [&_li]:before:text-lg">
            <li>
              自己資本比率：
              {financialData.equityRatio}％
            </li>
          </ul>

          <h2 className="text-xl mb-4">
            割安性
            <span className="text-base">
              {financialData.asOfDate &&
                `（${formatAsOfDate(financialData.asOfDate)}
          時点の株価${financialData.closePrice?.toLocaleString()}円を元に算出）`}
            </span>
          </h2>
          <ul className="mb-4 pl-4 grid grid-cols-2 gap-4 [&_li]:before:content-['•'] [&_li]:before:mr-3 [&_li]:before:text-lg">
            <li>
              PER（株価収益率）：
              {financialData.per !== null
                ? `${financialData.per}`
                : "データなし"}
            </li>
            <li>
              PBR（株価純資産倍率）：
              {financialData.pbr !== null
                ? `${financialData.pbr}`
                : "データなし"}
            </li>
          </ul>
        </section>
      ) : null}

      {/* 検索結果を表示するモーダル */}
      <dialog
        ref={searchResultRef}
        className="w-1/2 h-3/4 m-auto open:flex flex-col items-center rounded-xl"
      >
        <button
          type="button"
          className="pt-2 pr-4 self-end cursor-pointer"
          onClick={() => {
            searchResultRef.current?.close();
          }}
        >
          ×
        </button>
        <h2 className="text-2xl mt-4 mb-8">検索結果</h2>
        {searchData?.hasMore && (
          <p>該当件数が上限を超えています。検索条件を絞ってください。</p>
        )}
        <div className="w-3/5 h-3/4 min-h-0 overflow-y-auto border border-line">
          <ul>
            {searchData?.companies.map((company) => (
              <li key={company.code}>
                <button
                  type="button"
                  onClick={() => setSelectedCode(company.code)}
                  aria-pressed={selectedCode === company.code}
                  className={`block w-full px-3 py-1 text-left cursor-pointer
                    ${selectedCode === company.code ? "bg-primary text-white" : "hover:bg-textbg"}`}
                >
                  {company.code}：{company.companyName}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          className="px-8 py-2 my-8 text-xl text-white bg-primary rounded-sm hover:opacity-60 cursor-pointer"
          onClick={handleSelect}
          disabled={isLoading || selectedCode === ""}
        >
          選択
        </button>
      </dialog>
    </>
  );
}

export default Financials;
