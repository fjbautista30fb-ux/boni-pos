export type UserProfile = {
  uuid: string;
  role: string;
  isActive: boolean;
  name: string | null;
  storeId: string | number | null;
};
