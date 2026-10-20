import { useState, type ReactNode } from "react";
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

  const addCode = (code: string) => {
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
    setCompanies([])
  }

  return (
    <CompareContext.Provider
      value={{ companies, addCode, removeCode, clearCode }}
    >
      {children}
    </CompareContext.Provider>
  );
}
