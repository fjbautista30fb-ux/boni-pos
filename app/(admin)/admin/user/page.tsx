import { PageHeader } from "@/components/management/page-header";

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader title="Users" description="Manage your users" />
          <p className="px-4 text-sm text-muted-foreground lg:px-6">
            No users yet.
          </p>
        </div>
      </div>
    </div>
  );
}
