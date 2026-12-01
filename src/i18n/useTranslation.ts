import { useContext } from "react";
import { TranslationContext } from "./context";

export function useTranslation() { return useContext(TranslationContext); }
