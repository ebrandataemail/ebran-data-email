import { expect, test } from "bun:test";

import { filterAccounts, REVEAL_SECONDS, safeHttpUrl, secondsLeft } from "./vault";

const accounts = [
  { email: "toko@ebran.id", provider: "Gmail", usageTag: "Utama", note: null, projects: [{ name: "Katalog Batik" }] },
  { email: "admin@contoh.com", provider: "Outlook", usageTag: null, note: "cadangan", projects: [] },
];

test("a revealed password stays for 20 seconds", () => {
  expect(REVEAL_SECONDS).toBe(20);
  expect(secondsLeft(20_000, 0)).toBe(20);
  expect(secondsLeft(20_000, 19_100)).toBe(1);
  expect(secondsLeft(20_000, 25_000)).toBe(0);
});

test("search matches email, tag, note and project names, ignoring case", () => {
  expect(filterAccounts(accounts, "  EBRAN ").map((a) => a.email)).toEqual(["toko@ebran.id"]);
  expect(filterAccounts(accounts, "batik").map((a) => a.email)).toEqual(["toko@ebran.id"]);
  expect(filterAccounts(accounts, "Cadangan").map((a) => a.email)).toEqual(["admin@contoh.com"]);
  expect(filterAccounts(accounts, "")).toHaveLength(2);
  expect(filterAccounts(accounts, "tidak-ada")).toHaveLength(0);
});

test("only plain http(s) links without embedded credentials may open", () => {
  expect(safeHttpUrl("https://contoh.com/masuk")).toBe("https://contoh.com/masuk");
  expect(safeHttpUrl("http://contoh.com")).toBe("http://contoh.com");
  expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
  expect(safeHttpUrl("https://user:rahasia@contoh.com")).toBeNull();
  expect(safeHttpUrl("ftp://contoh.com")).toBeNull();
  expect(safeHttpUrl(null)).toBeNull();
});
