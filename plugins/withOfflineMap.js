const {
  withAndroidManifest,
  withAppBuildGradle,
} = require('@expo/config-plugins');

module.exports = function withOfflineMap(config) {
  config = withAndroidManifest(config, (config) => {
    const app = config.modResults.manifest.application[0];
    app.$['android:usesCleartextTraffic'] = 'true';
    return config;
  });

  config = withAppBuildGradle(config, (config) => {
    let contents = config.modResults.contents;

    if (!contents.includes("noCompress += ['mbtiles']")) {
      const marker = '    androidResources {';
      if (!contents.includes(marker)) {
        throw new Error('androidResources block မတွေ့ပါ');
      }
      contents = contents.replace(
        marker,
        marker + "\n        noCompress += ['mbtiles']"
      );
    }

    config.modResults.contents = contents;
    return config;
  });

  return config;
};
