import { useQuery } from "@tanstack/react-query";
import { getImport } from "./api";

export function useImport(importId: string, isEnabled = true) {
  return useQuery({
    queryKey: ["import", importId],
    queryFn: () => getImport(importId),
    enabled: isEnabled,
    staleTime: Infinity,
  });
}
