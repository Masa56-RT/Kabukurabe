import { createContext } from "react";

export type CompareColor = "red" | "blue" | "green"

export type CompareCompany = {
    code: string;
    color: CompareColor;
}

export type CompareContextValue = {
    companies: CompareCompany[];
    addCode: (code: string) => void;
    removeCode: (code: string) => void;
    clearCode: () => void;
}

export const CompareContext = createContext<CompareContextValue | undefined>(undefined)