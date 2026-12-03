"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import type { ImportSummary } from "@asset-lens/contracts";
import { deleteImport, listImports } from "@/lib/api";
import { countOf } from "@/lib/labels";
import { Notice } from "./Notice";

export function ImportHistory() {
  const queryClient = useQueryClient();
  const { data: imports, error, isPending } = useQuery({ queryKey: ["imports"], queryFn: listImports });
  const remove = useMutation({
    mutationFn: deleteImport,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["imports"] }),
  });
  const confirmRemoval = (item: ImportSummary) => {
    if (window.confirm(`Delete "${item.fileName}" and its results? This cannot be undone.`)) remove.mutate(item.id);
  };

  return (
    <section aria-labelledby="history-title">
      <h2 id="history-title" className="mb-4 text-xl font-semibold">
        Recent imports
      </h2>
      {isPending && <div className="skeleton h-40" aria-label="Loading recent imports" />}
      {error && (
        <Notice tone="warn" title="Recent imports are not available">
          {error.message} You can still upload a file and download the result.
        </Notice>
      )}
      {remove.error && (
        <div className="mb-3">
          <Notice tone="danger" title="The import was not deleted">
            {remove.error.message}
          </Notice>
        </div>
      )}
      {imports?.length === 0 && <p className="text-muted">Files you upload will be listed here.</p>}
      {imports && imports.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {imports.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-ground/60">
              <div className="min-w-0 flex-1">
                {item.status === "completed" ? (
                  <Link
                    href={`/imports/${item.id}`}
                    className="block truncate py-0.5 font-medium underline-offset-4 hover:underline"
                  >
                    {item.fileName}
                  </Link>
                ) : (
                  <p className="truncate py-0.5 font-medium">{item.fileName}</p>
                )}
                <p className={`text-sm ${item.status === "failed" ? "text-danger" : "text-muted"}`}>
                  {item.status === "failed" ? item.errorMessage : countOf(item.assetCount, "asset")}
                  {" · "}
                  <time dateTime={item.createdAt}>
                    {new Date(item.createdAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}
                  </time>
                </p>
              </div>
              <button
                type="button"
                onClick={() => confirmRemoval(item)}
                aria-label={`Delete ${item.fileName}`}
                className="grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M4 7h16M10 4h4M6 7l1 13h10l1-13M10 11v5M14 11v5" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
