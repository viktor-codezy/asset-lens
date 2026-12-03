"use client";

import type { ImportResponse } from "@asset-lens/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

interface UnsavedImport {
  unsavedImport: ImportResponse | null;
  setUnsavedImport: (result: ImportResponse) => void;
}

/** Holds a result the API could not save, so the user can still review and download it. */
const UnsavedImportContext = createContext<UnsavedImport>({ unsavedImport: null, setUnsavedImport: () => undefined });

export const useUnsavedImport = () => useContext(UnsavedImportContext);

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } }),
  );
  const [unsavedImport, setUnsavedImport] = useState<ImportResponse | null>(null);
  const contextValue = useMemo(() => ({ unsavedImport, setUnsavedImport }), [unsavedImport]);
  return (
    <QueryClientProvider client={queryClient}>
      <UnsavedImportContext.Provider value={contextValue}>{children}</UnsavedImportContext.Provider>
    </QueryClientProvider>
  );
}
