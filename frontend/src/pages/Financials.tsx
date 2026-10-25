import { useState, useRef, useEffect, type SubmitEvent } from "react";
import type { components } from "../types/api";
import { authenticatedAPI } from "../lib/api";

type CompaniesSearchResponse = components["schemas"]["CompaniesSearchResponse"];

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

      try {
        const result = await getSearchCompaniesData(keyword, controller.signal);

        if (controller.signal.aborted) return;

        setSearchData(result);

        // モーダルを開いて、検索結果を表示する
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

  return (
    <>
      <h1>財務データ確認</h1>

      <form className="flex gap-2" onSubmit={handleSubmit}>
        <input
          type="search"
          className="w-60 px-2 py-1 border border-line rounded-sm"
          onChange={(e) => setFormData(e.target.value)}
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

      {/* 検索結果を表示するモーダル */}
      <dialog
        ref={searchResultRef}
        className="w-1/2 h-3/4 m-auto open:flex flex-col items-center rounded-xl"
      >
        <button
          type="button"
          className="pt-2 pr-4 self-end cursor-pointer"
          onClick={() => searchResultRef.current?.close()}
        >
          ×
        </button>
        <h2 className="text-2xl mt-4 mb-8">検索結果</h2>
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
          // onClick={handleSelect}でselectedCodeを使って財務データ取得のfetchを行う
        >
          選択
        </button>
      </dialog>
    </>
  );
}

export default Financials;
