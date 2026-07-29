export type Category = {
  id: string | number;
  store_id: string | number;
  name: string;
  description: string | null;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
};
