"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent } from "react";
import { uploadFile } from "@/lib/api";
import { Notice } from "./Notice";
import { useUnsavedImport } from "./Providers";

const SAMPLES = ["sample_assets_1.xlsx", "sample_assets_2.csv"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function UploadArea() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setUnsavedImport } = useUnsavedImport();
  const fileInput = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > MAX_FILE_BYTES) throw new Error("This file is larger than 10 MB.");
      return uploadFile(file);
    },
    onSuccess: (result) => {
      if (result.id) {
        queryClient.setQueryData(["import", result.id], result);
        router.push(`/imports/${result.id}`);
      } else {
        setUnsavedImport(result);
        router.push("/imports/unsaved");
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["imports"] }),
  });

  const start = (file: File | null | undefined) => {
    if (file && !upload.isPending) upload.mutate(file);
  };
  const startSample = async (name: string) => {
    const response = await fetch(`/samples/${name}`);
    start(new File([await response.blob()], name));
  };
  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    start(event.dataTransfer.files[0]);
  };

  return (
    <div className="mt-10">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors ${isDragging ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-muted"}`}
      >
        <svg width="72" height="56" viewBox="0 0 72 56" fill="none" className="mx-auto mb-5" aria-hidden="true">
          <rect x="1" y="1" width="70" height="54" rx="8" className="fill-ground stroke-line" strokeWidth="2" />
          <path d="M1 18h70M1 36h70M25 1v54M48 1v54" className="stroke-line" strokeWidth="2" />
          <rect x="25" y="18" width="23" height="18" className="fill-accent-soft stroke-accent" strokeWidth="2" />
        </svg>
        <p className="text-lg font-medium">{isDragging ? "Drop it here" : "Drop a spreadsheet here"}</p>
        <p className="mt-1 text-muted">.xlsx or .csv, up to 10 MB</p>
        <input
          ref={fileInput}
          type="file"
          accept=".xlsx,.csv,.tsv"
          className="sr-only"
          aria-label="Choose a spreadsheet"
          tabIndex={-1}
          onChange={(event) => {
            start(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <button
          type="button"
          className="button button-primary mt-6 min-w-44"
          disabled={upload.isPending}
          onClick={() => fileInput.current?.click()}
        >
          {upload.isPending ? "Reading the file…" : "Choose a file"}
        </button>
      </div>
      {upload.error && (
        <div className="mt-4">
          <Notice tone="danger" title="This file could not be imported">
            {upload.error.message}
          </Notice>
        </div>
      )}
      <p className="mt-4 flex flex-wrap items-center gap-x-5 text-[15px] text-muted">
        No file at hand? Try one of ours:
        {SAMPLES.map((name) => (
          <button
            key={name}
            type="button"
            disabled={upload.isPending}
            onClick={() => void startSample(name)}
            className="min-h-11 text-accent underline underline-offset-4 hover:text-accent-dark"
          >
            {name}
          </button>
        ))}
      </p>
    </div>
  );
}
