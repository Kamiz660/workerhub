"use client";

import React, { createContext, useContext, useSyncExternalStore } from "react";
import { en } from "../locales/en";
import { ml } from "../locales/ml";

export type Language = "en" | "ml";

type DictionaryNode = string | { [key: string]: DictionaryNode };

const dictionaries: Record<Language, Record<string, DictionaryNode>> = {
  en,
  ml,
};

const LANG_STORAGE_KEY = "workerhub-lang";
const LANG_CHANGE_EVENT = "workerhub-lang-change";

function subscribeLanguage(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener("storage", handler);
  window.addEventListener(LANG_CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(LANG_CHANGE_EVENT, handler);
  };
}

function getLanguageSnapshot(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === "ml" ? "ml" : "en";
  } catch {
    return "en";
  }
}

function getServerLanguageSnapshot(): Language {
  return "en";
}

type DeepKey<T> = T extends object
  ? {
      [K in keyof T & string]: T[K] extends object
        ? `${K}.${DeepKey<T[K]>}`
        : K;
    }[keyof T & string]
  : never;

type TranslationKey = DeepKey<typeof en>;

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey | string, variables?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const language = useSyncExternalStore(
    subscribeLanguage,
    getLanguageSnapshot,
    getServerLanguageSnapshot
  );

  const setLanguage = (lang: Language) => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(LANG_CHANGE_EVENT));
    }
  };

  // Dot-notation translation helper with simple template variable replacement
  const t = (key: string, variables?: Record<string, string | number>): string => {
    const keys = key.split(".");
    let current: DictionaryNode | undefined = dictionaries[language];

    for (const k of keys) {
      if (current && typeof current === "object" && k in current) {
        current = current[k];
      } else {
        // Fallback to English dictionary if key missing in Malayalam
        let fallback: DictionaryNode | undefined = dictionaries["en"];
        for (const fk of keys) {
          if (fallback && typeof fallback === "object" && fk in fallback) {
            fallback = fallback[fk];
          } else {
            return key; // return key as final fallback
          }
        }
        current = fallback;
        break;
      }
    }

    if (typeof current !== "string") {
      return key;
    }

    // Replace variables in format {varName}
    let result = current;
    if (variables) {
      Object.entries(variables).forEach(([name, value]) => {
        result = result.replace(new RegExp(`{${name}}`, "g"), String(value));
      });
    }

    return result;
  };

  // Avoid hydrations mismatch by rendering children with default 'en' state initially
  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
