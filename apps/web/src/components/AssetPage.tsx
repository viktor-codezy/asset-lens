"use client";

import Link from "next/link";
import { toAssetRows } from "@/lib/assetFilters";
import { assetSummary } from "@/lib/labels";
import { useImport } from "@/lib/useImport";
import { AssetDetails } from "./AssetDetails";
import { Notice } from "./Notice";

export function AssetPage({ importId, assetId }: { importId: string; assetId: string }) {
  const { data: result, error } = useImport(importId);

  if (error) {
    return (
      <div className="max-w-2xl py-16">
        <Notice tone="danger" title="This asset could not be opened">
          {error.message}
        </Notice>
        <Link href="/" className="button mt-5">
          Back to upload
        </Link>
      </div>
    );
  }
  if (!result) {
    return (
      <div className="grid gap-5 py-12" aria-label="Loading asset" role="status">
        <div className="skeleton h-10 w-80 max-w-full" />
        <div className="skeleton h-96" />
      </div>
    );
  }

  const row = toAssetRows(result).find((item) => item.asset.id === assetId);
  if (!row) {
    return (
      <div className="max-w-2xl py-16">
        <Notice tone="danger" title="This asset could not be opened">
          It is not in this import any more. Reading the columns again makes a new list of assets.
        </Notice>
        <Link href={`/imports/${importId}`} className="button mt-5">
          Back to {result.fileName}
        </Link>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-4xl py-8 sm:py-10">
      <Link
        href={`/imports/${importId}`}
        className="inline-flex min-h-11 items-center text-[15px] text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        Back to {result.fileName}
      </Link>
      <h1 className="mt-1 break-words text-3xl font-semibold">{row.asset.model ?? "No model"}</h1>
      <p className="mt-2 text-muted">{assetSummary(row.asset)}</p>
      <div className="mt-6 rounded-2xl border border-line bg-surface px-6 pb-8 pt-2 sm:px-8">
        <AssetDetails row={row} canEdit />
      </div>
    </div>
  );
}
