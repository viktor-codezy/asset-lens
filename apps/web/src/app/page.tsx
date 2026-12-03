import { ImportHistory } from "@/components/ImportHistory";
import { UploadArea } from "@/components/UploadArea";

export default function HomePage() {
  return (
    <div className="grid gap-x-16 gap-y-14 py-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:py-20">
      <section>
        <h1 className="max-w-[16ch] text-4xl font-semibold sm:text-5xl">
          Turn messy asset spreadsheets into one clear list
        </h1>
        <p className="mt-5 max-w-[56ch] text-lg text-muted">
          Any column names, any order, any number of sheets. Every value links back to the cell it came from, so you can
          check it in seconds.
        </p>
        <UploadArea />
      </section>
      <ImportHistory />
    </div>
  );
}
