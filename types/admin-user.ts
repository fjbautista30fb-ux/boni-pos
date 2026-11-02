export type AdminUser = {
  /** auth user uuid; named `id` so it works with DataListTable */
  id: string;
  email: string | null;
  name: string | null;
  role: "admin" | "seller";
  is_active: boolean;
  store_ids: (string | number)[];
};
