import { expect, test } from "bun:test";

const { protectMainActivity } = require("./secure-android-window.js") as {
  protectMainActivity: (contents: string, language: string) => string;
};

test("Kotlin MainActivity activates FLAG_SECURE before React renders", () => {
  const before = "class MainActivity : ReactActivity() {\n  override fun onCreate(savedInstanceState: Bundle?) {\n    super.onCreate(null)\n  }\n}";
  const after = protectMainActivity(before, "kt");
  expect(after).toContain("    window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)\n    super.onCreate(null)");
  expect(protectMainActivity(after, "kt")).toBe(after);
});

test("Java MainActivity is supported and the plugin is idempotent", () => {
  const before = "class MainActivity extends ReactActivity {\n  protected void onCreate(Bundle state) {\n    super.onCreate(state);\n  }\n}";
  const after = protectMainActivity(before, "java");
  expect(after).toContain("    getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);\n    super.onCreate(state);");
  expect(protectMainActivity(after, "java")).toBe(after);
});

test("a missing Activity hook fails instead of releasing an unprotected app", () => {
  expect(() => protectMainActivity("class MainActivity {}", "kt")).toThrow();
});
