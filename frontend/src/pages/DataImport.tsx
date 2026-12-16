import { useState, useEffect } from "react";
import type { components } from "../types/api";
import { authenticatedAPI } from "../lib/api";

type LatestImportRunResponse = components["schemas"]["LatestImportRunResponse"];
type ImportFiles = {
  companies: File | null;
  financials: File | null;
  marketData: File | null;
};

const getLatestImportResult = async (): Promise<LatestImportRunResponse> => {
  const { data, response } = await authenticatedAPI.GET(
    "/api/v1/imports/latest",
  );

  if (data !== undefined) {
    return data;
  }

  throw new Error(`前回の実行結果の取得に失敗しました（${response.status}）`);
};

const formatImportStatus = (status: "running" | "succeeded" | "failed") => {
  switch (status) {
    case "running":
      return "実行中";
    case "succeeded":
      return "成功";
    case "failed":
      return "失敗";
  }
};

const formatValidateStatus = (status: "valid" | "invalid") => {
  switch (status) {
    case "valid":
      return "検証済み";
    case "invalid":
      return "検証エラー";
  }
};

function DataImport() {
  const [importFiles, setImportFiles] = useState<ImportFiles>({
    companies: null,
    financials: null,
    marketData: null,
  });
  const [isExecuting, setIsExecuting] = useState(false);
  const [executeError, setExecuteError] = useState("");
  const [latestRunData, setLastRunData] =
    useState<LatestImportRunResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let isCancelled = false;

    const loadLatestImportRunData = async () => {
      setIsLoading(true);
      setLoadError("");

      try {
        const result = await getLatestImportResult();

        if (!isCancelled) {
          setLastRunData(result);
        }
      } catch (error: unknown) {
        if (!isCancelled) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "前回の実行結果の取得で予期せぬエラーが発生しました。",
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadLatestImportRunData();

    return () => {
      isCancelled = true;
    };
  }, []);

  const latestImport = latestRunData?.import ?? null;

  return (
    <div className="flex flex-col">
      <h1 className="text-3xl mt-20 mb-12 mx-auto">データインポート</h1>
      <form className="mx-auto max-w-200 w-full">
        {/* 2カラム */}
        <div className="flex gap-20">
          <section className="w-full">
            <div className="flex flex-col mb-10">
              <label htmlFor="companies" className="text-xs mb-2">
                企業データ（companies）：
              </label>
              <input
                type="file"
                id="companies"
                className="ml-4 file:px-2 file:py-1 file:mr-3 file:self-center file:text-white file:bg-primary
                  file:rounded-sm file:hover:opacity-60 file:cursor-pointer"
                accept=".json,application/json"
              />
            </div>
            <div className="flex flex-col mb-10">
              <label htmlFor="financials" className="text-xs mb-2">
                財務データ（financials）：
              </label>
              <input
                type="file"
                id="financials"
                className="ml-4 file:px-2 file:py-1 file:mr-3 file:self-center file:text-white file:bg-primary
                  file:rounded-sm file:hover:opacity-60 file:cursor-pointer"
                accept=".json,application/json"
              />
            </div>
            <div className="flex flex-col mb-10">
              <label htmlFor="marketData" className="text-xs mb-2">
                市場データ（market_data）：
              </label>
              <input
                type="file"
                id="marketData"
                className="ml-4 file:px-2 file:py-1 file:mr-3 file:self-center file:text-white file:bg-primary
                  file:rounded-sm file:hover:opacity-60 file:cursor-pointer"
                accept=".json,application/json"
              />
            </div>
            <div>
              <p className="text-xs">実行ステータス</p>
              <p className="ml-4">ステータスを入れる</p>
            </div>
          </section>
          {isLoading ? (
            <p>前回の実行結果を取得中...</p>
          ) : loadError ? (
            <p>{loadError}</p>
          ) : !latestImport ? (
            <p>前回の取得結果がありません。</p>
          ) : (
            <section className="w-full">
              <p className="text-xs">前回の実行結果</p>
              <ul className="ml-4 text-sm list-[circle]">
                <li>
                  実行日時：
                  {new Date(latestImport.startedAt).toLocaleString("ja-JP", {
                    timeZone: "Asia/Tokyo",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    weekday: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </li>
                <li>実行者：{latestImport.importedBy.userName}</li>
                <li>
                  実行ステータス：{formatImportStatus(latestImport.status)}
                </li>
                {latestImport.errorMessage && (
                  <li>エラーメッセージ：{latestImport.errorMessage}</li>
                )}
                <li>
                  データ基準日：
                  {latestImport.asOfDate
                    ? new Date(latestImport.asOfDate).toLocaleString("ja-JP", {
                        timeZone: "Asia/Tokyo",
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })
                    : "-"}
                </li>
                <li>
                  ファイル別結果：
                  <ul>
                    <li className="ml-2 list-none">
                      企業データ：
                      <ul className="ml-8 list-[circle]">
                        <li>
                          ステータス：
                          {formatValidateStatus(
                            latestImport.fileResults.companies.status,
                          )}
                        </li>
                        <li>
                          件数：
                          {latestImport.fileResults.companies.count ?? "-"}
                        </li>
                        {latestImport.fileResults.companies.status ===
                          "invalid" && (
                          <li>
                            エラー：
                            {latestImport.fileResults.companies.errors?.join(
                              "、",
                            )}
                          </li>
                        )}
                      </ul>
                    </li>

                    <li className="ml-2 list-none">
                      財務データ：
                      <ul className="ml-8 list-[circle]">
                        <li>
                          ステータス：
                          {formatValidateStatus(
                            latestImport.fileResults.financials.status,
                          )}
                        </li>
                        <li>
                          件数：
                          {latestImport.fileResults.financials.count ?? "-"}
                        </li>
                        {latestImport.fileResults.financials.status ===
                          "invalid" && (
                          <li>
                            エラー：
                            {latestImport.fileResults.financials.errors?.join(
                              "、",
                            )}
                          </li>
                        )}
                      </ul>
                    </li>

                    <li className="ml-2 list-none">
                      市場データ：
                      <ul className="ml-8 list-[circle]">
                        <li>
                          ステータス：
                          {formatValidateStatus(
                            latestImport.fileResults.marketData.status,
                          )}
                        </li>
                        <li>
                          件数：
                          {latestImport.fileResults.marketData.count ?? "-"}
                        </li>
                        {latestImport.fileResults.marketData.status ===
                          "invalid" && (
                          <li>
                            エラー：
                            {latestImport.fileResults.marketData.errors?.join(
                              "、",
                            )}
                          </li>
                        )}
                      </ul>
                    </li>
                  </ul>
                </li>
              </ul>
            </section>
          )}
        </div>
        {/* 1カラム */}
        <div className="flex flex-col items-center mt-12">
          <button
            type="submit"
            className="px-8 py-2 my-8 self-center text-xl text-white bg-primary
              rounded-sm hover:opacity-60 cursor-pointer"
            disabled={isExecuting}
          >
            登録
          </button>
        </div>
      </form>
    </div>
  );
}

export default DataImport;
