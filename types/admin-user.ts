export type UserStatus = "pending" | "approved" | "rejected";

export type AdminUser = {
  /** auth user uuid; named `id` so it works with DataListTable */
  id: string;
  email: string | null;
  name: string | null;
  role: "admin" | "seller";
  is_active: boolean;
  status: UserStatus;
  /** Sign-up only: whether the login's email has been confirmed. */
  email_confirmed: boolean;
  /** Sign-up only: the store created for this request. */
  requested_store_id: string | number | null;
  requested_store_name: string | null;
  store_ids: (string | number)[];
};
