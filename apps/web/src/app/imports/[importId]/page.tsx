import { ImportPage } from "@/components/ImportPage";

export default async function Page({ params }: { params: Promise<{ importId: string }> }) {
  const { importId } = await params;
  return <ImportPage importId={importId} />;
}
