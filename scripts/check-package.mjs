// Verifies the npm tarball contents after `yarn prepare`: every "exports"
// target and native source ships, and tests or build artifacts do not.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const [pack] = JSON.parse(
  execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: root,
    encoding: 'utf8',
  })
);
const files = new Set(pack.files.map((file) => file.path));
const errors = [];

const targets = (value) =>
  typeof value === 'string'
    ? [value]
    : Object.values(value ?? {}).flatMap(targets);
const required = new Set([
  pkg.main,
  pkg.types,
  ...targets(pkg.exports),
  'CompassHeading.podspec',
  'android/build.gradle',
  'android/src/main/AndroidManifest.xml',
  'ios/CompassHeading.h',
  'ios/CompassHeading.mm',
  `${pkg.codegenConfig.jsSrcsDir}/NativeCompassHeading.ts`,
]);
for (const file of required) {
  const normalized = path.posix.normalize(file);
  if (!files.has(normalized)) errors.push(`missing ${normalized}`);
}

const forbidden = [
  /(^|\/)__tests__\//,
  /(^|\/)__mocks__\//,
  /^android\/build\//,
  /^ios\/build\//,
  /^android\/src\/test\//,
  /^example\//,
  /^type-tests\//,
  /^scripts\//,
  /(^|\/)\.[^/]+$/,
];
for (const file of files) {
  if (forbidden.some((pattern) => pattern.test(file))) {
    errors.push(`unexpected ${file}`);
  }
}

if (errors.length) {
  console.error('Package contents check failed (did you run `yarn prepare`?):');
  for (const error of errors) console.error(`  - ${error}`);
  process.exitCode = 1;
} else {
  console.log(
    `Package OK: ${files.size} files, ${(pack.unpackedSize / 1024).toFixed(1)} kB unpacked.`
  );
}
