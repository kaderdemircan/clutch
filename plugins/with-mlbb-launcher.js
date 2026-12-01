const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withMlbbLauncher(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const queries = (manifest.queries ??= []);
    const packages = ['com.mobile.legends', 'com.mobile.legends.usa'];
    const missing = packages.filter((name) =>
      !queries.some((query) => query.package?.some((entry) => entry.$['android:name'] === name)),
    );
    if (missing.length) {
      queries.push({ package: missing.map((name) => ({ $: { 'android:name': name } })) });
    }
    return mod;
  });
};
