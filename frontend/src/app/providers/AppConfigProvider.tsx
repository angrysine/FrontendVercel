"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type ConfigMap = Record<string, string>;

type AppConfigContextValue = {
  values: ConfigMap;
  getValue: (key: string) => string | undefined;
  setValue: (key: string, value: string) => void;
  mergeValues: (newValues: ConfigMap) => void;
};

const defaultConfig: ConfigMap = {
  backendUrl: process.env.NEXT_PUBLIC_BACKEND_URL ?? "https://oliguretic-legibly-devora.ngrok-free.app/",
  createFormRoute: process.env.NEXT_PUBLIC_CREATE_FORM_ROUTE ?? "forms/",
  getAnswerSummariesRoute: process.env.NEXT_PUBLIC_GET_ANSWER_SUMMARIES_ROUTE ?? "forms/answers-with-summary/",
  getFileDownloadUrlRoute: process.env.NEXT_PUBLIC_GET_FILE_DOWNLOAD_URL_ROUTE ?? "/pdf-url",
  environment: process.env.NEXT_PUBLIC_ENVIRONMENT ?? "local",
};

const AppConfigContext = createContext<AppConfigContextValue | null>(null);

export function AppConfigProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [values, setValues] = useState<ConfigMap>(defaultConfig);

  const getValue = useCallback(
    (key: string) => values[key],
    [values]
  );

  const setValue = useCallback((key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const mergeValues = useCallback((newValues: ConfigMap) => {
    setValues((prev) => ({ ...prev, ...newValues }));
  }, []);

  const contextValue = useMemo(
    () => ({
      values,
      getValue,
      setValue,
      mergeValues,
    }),
    [values, getValue, setValue, mergeValues]
  );

  return (
    <AppConfigContext.Provider value={contextValue}>
      {children}
    </AppConfigContext.Provider>
  );
}

export function useAppConfig() {
  const context = useContext(AppConfigContext);

  if (!context) {
    throw new Error("useAppConfig must be used within AppConfigProvider");
  }

  return context;
}
