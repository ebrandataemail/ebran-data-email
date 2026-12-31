// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface GetVaultAccountInput {
  id: string;
}
export interface GetVaultAccountOutput {
  id: string;
  email: string;
  provider: string;
  hasPassword: boolean;
  hasAltPassword: boolean;
  lovableStatus: string;
  usageTag: string | null;
  note: string | null;
  projects: {
    id: string;
    name: string;
    url: string | null;
    note: string | null;
  }[];
}
export function getVaultAccount(input: GetVaultAccountInput): Promise<GetVaultAccountOutput> {
  const { id, ...rest } = input;
  return api.get<GetVaultAccountOutput>(`/api/public/vault/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListVaultAccountsOutput {
  accounts: {
    id: string;
    email: string;
    provider: string;
    hasPassword: boolean;
    hasAltPassword: boolean;
    lovableStatus: string;
    usageTag: string | null;
    note: string | null;
    projects: {
      id: string;
      name: string;
      url: string | null;
      note: string | null;
    }[];
  }[];
}
export function listVaultAccounts(): Promise<ListVaultAccountsOutput> {
  return api.get<ListVaultAccountsOutput>(`/api/public/vault`);
}

export interface RevealVaultPasswordInput {
  id: string;
}
export interface RevealVaultPasswordOutput {
  password: string | null;
  altPassword: string | null;
}
/** Reveal one password only after an explicit user action */
export function revealVaultPassword(input: RevealVaultPasswordInput): Promise<RevealVaultPasswordOutput> {
  const { id, ...rest } = input;
  return api.post<RevealVaultPasswordOutput>(`/api/public/vault/${encodeURIComponent(String(id))}`, rest);
}
