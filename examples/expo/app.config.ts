export default {
  name: "Deed",
  slug: "deed-example",
  version: "0.1.0",
  scheme: "deednotes",
  platforms: ["ios", "android"],
  ios: { bundleIdentifier: "dev.deed.example" },
  android: { package: "dev.deed.example" },
  plugins: ["expo-quick-actions"],
};
