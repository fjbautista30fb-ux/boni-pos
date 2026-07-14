import { PublicCatalog } from "@/components/catalog/public-catalog";
import { fetchPublicCatalog } from "@/lib/queries/catalog";

export default async function PublicStoreCatalogPage({
  params,
}: {
  params: Promise<{ storeId: string }>;
}) {
  const { storeId } = await params;
  const catalog = await fetchPublicCatalog(storeId);

  if (!catalog) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <h1 className="text-xl font-semibold tracking-tight">Store not found</h1>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          This store is unavailable or the link is incorrect.
        </p>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col bg-background">
      <PublicCatalog
        storeName={catalog.storeName}
        products={catalog.products}
      />
    </main>
  );
}
