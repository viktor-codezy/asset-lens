"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { getImport } from "@/lib/api";
import { ImportReview } from "./ImportReview";
import { Notice } from "./Notice";
import { useUnsavedImport } from "./Providers";

export function ImportPage({ importId }: { importId: string }) {
  const { unsavedImport } = useUnsavedImport();
  const isUnsaved = importId === "unsaved";
  const { data, error } = useQuery({
    queryKey: ["import", importId],
    queryFn: () => getImport(importId),
    enabled: !isUnsaved,
    staleTime: Infinity,
  });
  const result = isUnsaved ? unsavedImport : data;

  if (result) return <ImportReview result={result} />;
  if (error || isUnsaved) {
    return (
      <div className="max-w-2xl py-16">
        <Notice tone="danger" title="This import could not be opened">
          {error?.message ?? "It was not saved. Please upload the file again."}
        </Notice>
        <Link href="/" className="button mt-5">
          Back to upload
        </Link>
      </div>
    );
  }
  return (
    <div className="grid gap-5 py-12" aria-label="Loading import" role="status">
      <div className="skeleton h-10 w-80 max-w-full" />
      <div className="skeleton h-96" />
    </div>
  );
}
