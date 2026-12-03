"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { assetSummary } from "@/lib/labels";
import { AssetDetails } from "./AssetDetails";
import type { AssetDrawerProps } from "./asset.interfaces";

export function AssetDrawer({ row, importId, onClose }: AssetDrawerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { asset } = row;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label="Asset details"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="drawer m-0 ml-auto h-dvh max-h-none w-full max-w-xl overflow-y-auto border-l border-line bg-surface p-0 text-ink backdrop:bg-ink/25"
    >
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">{asset.model ?? "No model"}</h2>
            <p className="mt-1 text-muted">{assetSummary(asset)}</p>
          </div>
          <div className="flex shrink-0 gap-1">
            {importId && asset.id && (
              <Link
                href={`/imports/${importId}/assets/${asset.id}`}
                aria-label="Open details page"
                title="Open details page"
                className="grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-ground hover:text-ink"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
                </svg>
              </Link>
            )}
            <button
              type="button"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
              className="grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-ground hover:text-ink"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </div>
        <AssetDetails row={row} canEdit={importId !== null} />
      </div>
    </dialog>
  );
}
