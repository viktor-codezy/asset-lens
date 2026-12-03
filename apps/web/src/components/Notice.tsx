import type { ReactNode } from "react";
import { TONES } from "./notice.constants";

export function Notice({ tone, title, children }: { tone: keyof typeof TONES; title: string; children?: ReactNode }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`rounded-xl border px-5 py-4 ${TONES[tone]}`}>
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-[15px] text-ink">{children}</div>}
    </div>
  );
}
