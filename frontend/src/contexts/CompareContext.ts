import { createContext } from "react";

export type CompareColor = "red" | "blue" | "green";

export type CompareCompany = {
  code: string;
  companyName: string;
  color: CompareColor;
};

export type CompareContextValue = {
  companies: CompareCompany[];
  addCode: (code: string, companyName: string) => void;
  removeCode: (code: string) => void;
  clearCode: () => void;
  syncCompanies: (
    compnies: Pick<CompareCompany, "code" | "companyName">[],
  ) => void;
};

export const CompareContext = createContext<CompareContextValue | undefined>(
  undefined,
);
