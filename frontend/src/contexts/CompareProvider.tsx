import { useState, useCallback, type ReactNode } from "react";
import {
  CompareContext,
  type CompareCompany,
  type CompareColor,
} from "./CompareContext";

type Props = {
  children: ReactNode;
};

const colors: CompareColor[] = ["red", "blue", "green"];

export function CompareProvider({ children }: Props) {
  const [companies, setCompanies] = useState<CompareCompany[]>([]);

  const addCode = (code: string, companyName: string) => {
    setCompanies((prev) => {
      if (prev.some((company) => company.code === code)) return prev;
      const unusedColor = colors.find(
        (color) => !prev.some((company) => company.color === color),
      );
      if (unusedColor === undefined) return prev;

      return [
        ...prev,
        {
          code,
          companyName,
          color: unusedColor,
        },
      ];
    });
  };

  const removeCode = (code: string) => {
    setCompanies((prev) => {
      if (!prev.some((company) => company.code === code)) return prev;

      return prev.filter((company) => company.code !== code);
    });
  };

  const clearCode = () => {
    setCompanies([]);
  };

  const syncCompanies = useCallback(
    (incoming: Pick<CompareCompany, "code" | "companyName">[]) => {
      setCompanies((prev) => {
        // 残る企業の色を先に確保
        const retained = prev.filter((company) =>
          incoming.some((item) => item.code === company.code),
        );

        const usedColors = new Set(retained.map((company) => company.color));

        const next: CompareCompany[] = [];

        for (const item of incoming) {
          const existing = retained.find(
            (company) => company.code === item.code,
          );

          const color =
            existing?.color ??
            colors.find((candidate) => !usedColors.has(candidate));

          // 色が足りない場合は更新しない
          if (color === undefined) return prev;

          usedColors.add(color);
          next.push({ ...item, color });
        }

        // 含まれている会社、順番が同じなら更新しない
        const unchanged =
          prev.length === next.length &&
          prev.every(
            (company, index) =>
              company.code === next[index].code &&
              company.companyName === next[index].companyName &&
              company.color === next[index].color,
          );

        return unchanged ? prev : next;
      });
    },
    [],
  );

  return (
    <CompareContext.Provider
      value={{ companies, addCode, removeCode, clearCode, syncCompanies }}
    >
      {children}
    </CompareContext.Provider>
  );
}
