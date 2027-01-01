// Keep the Android Activity secure from its first frame, without another native dependency.
//
// Use the Expo-generated Activity's onCreate hook. Unexpected templates fail
// prebuild rather than silently produce an unprotected release.
const FLAG = "android.view.WindowManager.LayoutParams.FLAG_SECURE";

function protectMainActivity(contents, language) {
  if (language !== "kt" && language !== "java") {
    throw new Error("Unsupported Android MainActivity language: " + language);
  }
  const statement = language === "kt"
    ? "window.addFlags(" + FLAG + ")"
    : "getWindow().addFlags(" + FLAG + ");";
  if (contents.includes(statement)) return contents;

  const anchor = /^([ \t]*)super\.onCreate\([^\r\n]*\);?[ \t]*$/m;
  if (!anchor.test(contents)) {
    throw new Error("Unable to enable FLAG_SECURE: MainActivity onCreate template changed.");
  }
  return contents.replace(anchor, (line, whitespace) => {
    return whitespace + statement + "\n" + line;
  });
}

module.exports = function withSecureAndroidWindow(config) {
  const { withMainActivity } = require("expo/config-plugins");
  return withMainActivity(config, (config) => {
    const { contents, language } = config.modResults;
    config.modResults.contents = protectMainActivity(contents, language);
    return config;
  });
};
module.exports.protectMainActivity = protectMainActivity;
