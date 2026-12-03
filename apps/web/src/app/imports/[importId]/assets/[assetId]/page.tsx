import { AssetPage } from "@/components/AssetPage";

export default async function Page({ params }: { params: Promise<{ importId: string; assetId: string }> }) {
  const { importId, assetId } = await params;
  return <AssetPage importId={importId} assetId={assetId} />;
}
