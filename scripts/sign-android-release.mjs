// Points the release build of the generated Android project at HeroFit's own keystore.
// Runs in CI after `expo prebuild`; the keystore and passwords come from repository secrets
// (HEROFIT_KEYSTORE_FILE, HEROFIT_KEYSTORE_PASSWORD, HEROFIT_KEY_ALIAS, HEROFIT_KEY_PASSWORD).
// Fails instead of silently shipping an APK signed with the public debug key.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const gradlePath = process.argv[2] ?? 'android/app/build.gradle';
const required = ['HEROFIT_KEYSTORE_FILE', 'HEROFIT_KEYSTORE_PASSWORD', 'HEROFIT_KEY_ALIAS', 'HEROFIT_KEY_PASSWORD'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing signing settings: ${missing.join(', ')}`);
  process.exit(1);
}
if (!existsSync(process.env.HEROFIT_KEYSTORE_FILE)) {
  console.error('The keystore file does not exist.');
  process.exit(1);
}

let gradle = readFileSync(gradlePath, 'utf8');
const releaseConfig = `
        release {
            storeFile file(System.getenv('HEROFIT_KEYSTORE_FILE'))
            storePassword System.getenv('HEROFIT_KEYSTORE_PASSWORD')
            keyAlias System.getenv('HEROFIT_KEY_ALIAS')
            keyPassword System.getenv('HEROFIT_KEY_PASSWORD')
        }`;

const signingStart = gradle.indexOf('signingConfigs {');
const releaseType = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
if (signingStart < 0 || !releaseType.test(gradle)) {
  console.error('build.gradle no longer has the expected signing blocks; update this script.');
  process.exit(1);
}
const insertAt = signingStart + 'signingConfigs {'.length;
gradle = gradle.slice(0, insertAt) + releaseConfig + gradle.slice(insertAt);
gradle = gradle.replace(releaseType, '$1signingConfig signingConfigs.release');
writeFileSync(gradlePath, gradle);
console.log('Release build signed with the HeroFit keystore.');
