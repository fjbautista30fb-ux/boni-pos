export type UserProfile = {
  uuid: string;
  role: string;
  isActive: boolean;
  name: string | null;
  /** Sellers: the ACTIVE store (from the switcher cookie). Admins: null. */
  storeId: string | number | null;
  /** Sellers: every store they belong to. */
  storeIds: (string | number)[];
};
