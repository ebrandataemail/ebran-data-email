import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ClientProfile } from "@/lib/clients/client-ai-shared";

vi.mock("@/lib/assistant/assistant.server", () => ({
  PERSONA: "Test persona",
  runObject: vi.fn(),
}));

import { runObject } from "@/lib/assistant/assistant.server";
import {
  buildClientProfile,
  generateClientCard,
  generateClientField,
  type ClientBrief,
} from "@/lib/clients/client-ai.server";

const profile: ClientProfile = {
  name: "",
  legalName: "",
  industry: "",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  website: "",
  address: "",
  city: "",
  overview: "",
  description: "",
  companyProfile: "",
  scopeOfWork: "",
  internalNotes: "",
  vaultNotes: "",
  tags: [],
  servicePriority: "standard",
  painPoints: [],
  agencyGoals: [],
  toneOfVoice: "",
  primaryColor: "",
  secondaryColor: "",
  fonts: [],
  dos: [],
  donts: [],
  importantNotes: [],
};

const brief = {
  type: "client",
  client: { website: "https://example.com/" },
  brandProfile: null,
  projects: [],
  tasks: [],
  timeline: [],
  digitalAssets: [],
  documents: [],
  brandSources: [],
  securityNote: "",
} as unknown as ClientBrief;

const responses: unknown[] = [];
const runObjectMock = vi.mocked(runObject);

beforeEach(() => {
  responses.length = 0;
  runObjectMock.mockReset();
  runObjectMock.mockImplementation(async () => responses.shift() as never);
});

afterEach(() => vi.restoreAllMocks());

describe("client AI website references", () => {
  it("keeps website and social inputs as references without making outbound requests", async () => {
    responses.push(profile, profile);
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("fetch must not run"));

    const websiteResult = await buildClientProfile({
      mode: "url",
      text: "https://example.com",
      platform: "instagram",
      file: null,
      brief: null,
    });
    const socialResult = await buildClientProfile({
      mode: "social",
      text: "@example",
      platform: "instagram",
      file: null,
      brief: null,
    });

    expect(websiteResult.sources).toEqual(["https://example.com/"]);
    expect(websiteResult.warnings.join(" ")).toContain("AI tidak membuka website");
    expect(socialResult.sources).toEqual(["https://www.instagram.com/example/"]);
    expect(socialResult.warnings.join(" ")).toContain("AI tidak membuka halaman sosial");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("does not fetch saved client websites for prompts, fields, or cards", async () => {
    responses.push(profile, { value: "Ringkasan tersimpan" }, { toneOfVoice: "Ramah" });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("fetch must not run"));

    const promptResult = await buildClientProfile({
      mode: "prompt",
      text: "Susun profil berdasarkan data tersimpan",
      platform: "instagram",
      file: null,
      brief,
    });
    const fieldResult = await generateClientField("company_overview", brief);
    const cardResult = await generateClientCard("brand", brief);

    expect(promptResult.sources).toEqual(["https://example.com/"]);
    expect(promptResult.warnings.join(" ")).toContain("AI tidak membuka situs");
    expect(fieldResult.sources).toEqual([]);
    expect(cardResult.sources).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});