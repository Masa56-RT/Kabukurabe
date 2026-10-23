import { useState, useEffect, useContext, useRef } from "react";
import { useSearchParams } from "react-router";
import { CompareContext } from "../contexts/CompareContext";
import type { components } from "../types/api";
import { authenticatedAPI } from "../lib/api";
import { formatAsOfDate } from "../utils/date";
import {
  industryGroups,
  type IndustryCode,
  isIndustryCode,
  industriesByName,
} from "../constants/industries";

import {
  ScatterChart,
  Scatter as RechartsScatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Symbols,
  type ScatterShapeProps,
  matchByDataKey,
  interpolate,
  type AnimationInterpolateFn,
  type ScatterPointItem,
  type CartesianLayout,
  type TooltipContentProps,
} from "recharts";

type ScatterResponse = components["schemas"]["ScatterResponse"];
type AxisType =
  | "profitabilityScore"
  | "growthScore"
  | "safetyScore"
  | "valuationScore";
type AxisTypeJp = "収益性" | "成長性" | "安全性" | "割安性";

const isAxisType = (value: string | null): value is AxisType => {
  return (
    value === "profitabilityScore" ||
    value === "growthScore" ||
    value === "safetyScore" ||
    value === "valuationScore"
  );
};

type CompanyTooltipProps = TooltipContentProps & {
  xKey: AxisType;
  yKey: AxisType;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
};

const toAxisTypeJp: Record<AxisType, AxisTypeJp> = {
  profitabilityScore: "収益性",
  growthScore: "成長性",
  safetyScore: "安全性",
  valuationScore: "割安性",
};

const getScatterData = async (): Promise<ScatterResponse> => {
  const { data, response } = await authenticatedAPI.GET("/api/v1/scatter");

  if (data !== undefined) {
    return data;
  }

  throw new Error(`散布図データの取得に失敗しました（${response.status}）`);
};

const IndustryPoint = (props: ScatterShapeProps) => {
  const item = props.payload as
    | components["schemas"]["ScatterItem"]
    | undefined;

  const color = item
    ? industriesByName.get(item.industryType)?.color
    : undefined;

  return <Symbols {...props} type="circle" fill={color ?? "#666666"} />;
};

const animateScatterPoints: AnimationInterpolateFn<
  ScatterPointItem,
  CartesianLayout
> = (items, t) => {
  if (items === null) return [];

  return items.flatMap((item): ScatterPointItem[] => {
    if (item.status === "removed") {
      // 削除する点は、その場で縮小してから取り除く
      if (t === 1) return [];

      return [
        {
          ...item.prev,
          size: interpolate(item.prev.size, 0, t),
        },
      ];
    }

    if (item.status === "added") {
      // 追加する点は、小さい状態から大きくする
      return [
        {
          ...item.next,
          size: interpolate(0, item.next.size, t),
        },
      ];
    }

    // 残る点は、軸変更時の移動とサイズ変化を維持する
    return [
      {
        ...item.next,
        cx:
          item.next.cx == null
            ? undefined
            : interpolate(item.prev.cx, item.next.cx, t),
        cy:
          item.next.cy == null
            ? undefined
            : interpolate(item.prev.cy, item.next.cy, t),
        size: interpolate(item.prev.size, item.next.size, t),
      },
    ];
  });
};

const CompanyTooltip = ({
  active,
  payload,
  xKey,
  yKey,
  onMouseEnter,
  onMouseLeave,
}: CompanyTooltipProps) => {
  const compareContext = useContext(CompareContext);

  if (!active || payload.length === 0) return null;

  const item = payload[0]?.payload as
    | components["schemas"]["ScatterItem"]
    | undefined;

  if (!item) return null;

  const isSelected =
    compareContext?.companies.some((company) => company.code === item.code) ??
    false;

  const cannotAdd =
    !compareContext || isSelected || compareContext.companies.length >= 3;

  return (
    <div
      data-company-tooltip
      className="rounded-lg border border-line bg-white p-3 shadow-md"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <p className="mb-2 font-bold">
        {item.companyName}（{item.code}）
      </p>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm mb-2">
        {(Object.keys(toAxisTypeJp) as AxisType[]).map((key) => {
          const selected = key === xKey || key === yKey;
          const emphasis = selected ? "font-bold" : "text-gray-500";

          return (
            <div
              key={key}
              className={`flex items-center justify-between gap-3 ${emphasis}`}
            >
              <dt>
                {toAxisTypeJp[key]}
                {key === xKey && "（X軸）"}
                {key === yKey && "（Y軸）"}
              </dt>
              <dd>{item[key]}</dd>
            </div>
          );
        })}
      </dl>
      <div className="flex gap-2">
        <button
          type="button"
          className="px-2 border border-line rounded-sm text-sm bg-textbg cursor-pointer
            disabled:cursor-not-allowed"
          disabled
        >
          詳細
        </button>
        <button
          type="button"
          onClick={() => compareContext?.addCode(item.code, item.companyName)}
          disabled={cannotAdd}
          className="enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-60
            border border-line bg-textbg rounded-sm px-2 text-sm"
        >
          {isSelected ? "追加済み" : "比較へ追加"}
        </button>
      </div>
    </div>
  );
};

function Scatter() {
  const [scatterData, setScatterData] = useState<ScatterResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const xParam = searchParams.get("x");
  const currentX = isAxisType(xParam) ? xParam : "profitabilityScore";
  const yParam = searchParams.get("y");
  const currentY = isAxisType(yParam) ? yParam : "growthScore";
  const industryParams = searchParams.getAll("industry");
  const selectedCodes: IndustryCode[] =
    industryParams.length === 0
      ? industryGroups.flatMap((group) =>
          group.industries.map((industry) => industry.code),
        )
      : industryParams.includes("none")
        ? []
        : industryParams.filter(isIndustryCode);

  const visibleItems = scatterData?.items.filter((item) => {
    const industry = industriesByName.get(item.industryType);

    return industry !== undefined && selectedCodes.includes(industry.code);
  });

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

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (
        e.target instanceof Element &&
        e.target.closest("[data-company-tooltip]")
      ) {
        return;
      }
      setIsTooltipOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        clearTimeout(closeTimerRef.current)
      }
    }
  }, [])

  const handleAxisChange = (axis: "x" | "y", value: string) => {
    if (!isAxisType(value)) return;

    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set(axis, value);
      return next;
    });
  };

  const handleIndustryChange = (
    codes: readonly IndustryCode[],
    checked: boolean,
  ) => {
    const nextCodes = new Set(selectedCodes);

    codes.forEach((code) => {
      if (checked) {
        nextCodes.add(code);
      } else {
        nextCodes.delete(code);
      }
    });

    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("industry");

      if (nextCodes.size === 0) {
        next.set("industry", "none");
      } else {
        nextCodes.forEach((code) => next.append("industry", code));
      }

      return next;
    });
  };

  const handleSelectAll = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("industry");
      return next;
    });
  };

  const handleClearAll = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("industry", "none");
      return next;
    });
  };

  const isAllSelected = industryGroups.every((group) =>
    group.industries.every((industry) => selectedCodes.includes(industry.code)),
  );

  const cancelClose = () => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openTooltip = () => {
    cancelClose();
    setIsTooltipOpen(true);
  };

  const scheduleClose = () => {
    cancelClose();

    closeTimerRef.current = setTimeout(() => {
      setIsTooltipOpen(false);
      closeTimerRef.current = null;
    }, 300);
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
        <h1>散布図</h1>
        {scatterData?.asOfDate && (
          <p className="text-xs">
            最新の決算データと{formatAsOfDate(scatterData.asOfDate)}
            時点の市場データをもとに算出
          </p>
        )}
      </section>

      <div className="flex gap-20">
        <section>
          {/* 軸の選択 */}
          <div className="flex gap-8 justify-start mb-10">
            <div className="flex gap-1 items-center">
              <label htmlFor="X-axis">X軸：</label>
              <select
                id="X-axis"
                className="px-4 py-2 bg-textbg border border-line rounded-lg"
                onChange={(e) => handleAxisChange("x", e.target.value)}
                value={currentX}
              >
                <option value="profitabilityScore">収益性</option>
                <option value="growthScore">成長性</option>
                <option value="safetyScore">安全性</option>
                <option value="valuationScore">割安性</option>
              </select>
            </div>
            <div className="flex gap-1 items-center">
              <label htmlFor="Y-axis">Y軸：</label>
              <select
                id="Y-axis"
                className="px-4 py-2 bg-textbg border border-line rounded-lg"
                onChange={(e) => handleAxisChange("y", e.target.value)}
                value={currentY}
              >
                <option value="profitabilityScore">収益性</option>
                <option value="growthScore">成長性</option>
                <option value="safetyScore">安全性</option>
                <option value="valuationScore">割安性</option>
              </select>
            </div>
          </div>
          {/* 散布図 */}
          <div className="w-180 h-180">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ bottom: 20, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" />

                <XAxis
                  type="number"
                  dataKey={currentX}
                  name={toAxisTypeJp[currentX]}
                  domain={[0, 100]}
                  allowDataOverflow
                  label={{
                    value: toAxisTypeJp[currentX],
                    position: "insideBottom",
                    offset: -12,
                  }}
                />

                <YAxis
                  type="number"
                  dataKey={currentY}
                  name={toAxisTypeJp[currentY]}
                  domain={[0, 100]}
                  allowDataOverflow
                  label={{
                    value: toAxisTypeJp[currentY],
                    position: "insideLeft",
                    style: {
                      writingMode: "vertical-rl",
                      textOrientation: "upright",
                    },
                    dy: -30,
                  }}
                />

                <Tooltip
                  content={(props) => (
                    <CompanyTooltip
                      {...props}
                      xKey={currentX}
                      yKey={currentY}
                      onMouseEnter={openTooltip}
                      onMouseLeave={scheduleClose}
                    />
                  )}
                  cursor={{ strokeDasharray: "3 3" }}
                  isAnimationActive={false}
                  active={isTooltipOpen}
                  trigger="hover"
                  wrapperStyle={{ pointerEvents: "auto" }}
                />

                <RechartsScatter
                  onMouseEnter={openTooltip}
                  onMouseLeave={scheduleClose}
                  data={visibleItems}
                  shape={IndustryPoint}
                  animationMatchBy={matchByDataKey("companyId")}
                  animationDuration={200}
                  animationEasing="ease-out"
                  animationInterpolateFn={animateScatterPoints}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="border border-line p-2">
          <div className="flex justify-between mb-4">
            <h2>業種</h2>
            <div className="flex gap-2">
              <button
                type="button"
                className="border border-line bg-textbg px-2 rounded-lg 
                  disabled:opacity-60 disabled:cursor-not-allowed"
                onClick={handleSelectAll}
                disabled={isAllSelected}
              >
                全て選択
              </button>
              <button
                type="button"
                className="border border-line bg-textbg px-2 rounded-lg 
                  disabled:opacity-60 disabled:cursor-not-allowed"
                onClick={handleClearAll}
                disabled={selectedCodes.length === 0}
              >
                全て解除
              </button>
            </div>
          </div>
          <div>
            <ul className="columns-2 gap-6">
              {industryGroups.map((group) => {
                const codes = group.industries.map((industry) => industry.code);

                const allChecked = codes.every((code) =>
                  selectedCodes.includes(code),
                );

                const someChecked = codes.some((code) =>
                  selectedCodes.includes(code),
                );

                return (
                  <li key={group.label} className="mb-3 break-inside-avoid">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        ref={(element) => {
                          if (element) {
                            element.indeterminate = someChecked && !allChecked;
                          }
                        }}
                        onChange={(event) =>
                          handleIndustryChange(
                            codes,
                            event.currentTarget.checked,
                          )
                        }
                      />

                      {group.industries.length === 1 && (
                        <span
                          aria-hidden="true"
                          className="size-3 shrink-0 rounded-full"
                          style={{ backgroundColor: group.industries[0].color }}
                        />
                      )}

                      <span className="font-bold">{group.label}</span>
                    </label>

                    {group.industries.length > 1 && (
                      <ul className="mt-2 space-y-2 pl-6">
                        {group.industries.map((industry) => (
                          <li key={industry.code}>
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={selectedCodes.includes(industry.code)}
                                onChange={(event) =>
                                  handleIndustryChange(
                                    [industry.code],
                                    event.currentTarget.checked,
                                  )
                                }
                              />
                              <span
                                aria-hidden="true"
                                className="size-3 shrink-0 rounded-full"
                                style={{ backgroundColor: industry.color }}
                              />
                              <span>{industry.label}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}

export default Scatter;
