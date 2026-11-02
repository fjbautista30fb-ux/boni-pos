import {
  StorePicker,
  type StorePickerItem,
} from "@/components/admin/store-picker";
import { PageHeader } from "@/components/management/page-header";

export function StoreChooserPage({
  title,
  description,
  items,
  basePath,
}: {
  title: string;
  description: string;
  items: StorePickerItem[];
  basePath: string;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader title={title} description={description} />
          <StorePicker items={items} basePath={basePath} />
        </div>
      </div>
    </div>
  );
}
