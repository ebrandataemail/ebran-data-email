import { z } from "zod/v4";

export const VaultProject = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string().nullable(),
  note: z.string().nullable(),
});

export const VaultAccount = z.object({
  id: z.string(),
  email: z.string(),
  provider: z.string(),
  hasPassword: z.boolean(),
  hasAltPassword: z.boolean(),
  lovableStatus: z.string(),
  usageTag: z.string().nullable(),
  note: z.string().nullable(),
  projects: z.array(VaultProject),
});

export const VaultAccountList = z.object({
  accounts: z.array(VaultAccount),
});

export const VaultPassword = z.object({
  password: z.string().nullable(),
  altPassword: z.string().nullable(),
});