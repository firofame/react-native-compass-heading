// Runs React Native Codegen for the Turbo Module spec (Android + iOS) and
// checks that the Kotlin and Objective-C++ modules implement every generated
// method and only emit generated events. Needs no Android SDK or Xcode.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const specName = pkg.codegenConfig.name;
const moduleName = 'CompassHeading';
const out = mkdtempSync(path.join(tmpdir(), 'compass-codegen-'));
const errors = [];

function findFile(dir, name) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFile(full, name);
      if (found) return found;
    } else if (entry.name === name) {
      return full;
    }
  }
  return undefined;
}

function read(...parts) {
  return readFileSync(path.join(root, ...parts), 'utf8');
}

try {
  const script = path.join(
    path.dirname(require.resolve('react-native/package.json')),
    'scripts/generate-codegen-artifacts.js'
  );
  for (const platform of ['android', 'ios']) {
    execFileSync(
      process.execPath,
      [script, '-p', root, '-t', platform, '-o', path.join(out, platform)],
      { stdio: ['ignore', 'ignore', 'inherit'] }
    );
  }

  // Android: abstract methods and emitters of the generated Java spec.
  const javaFile = findFile(
    path.join(out, 'android'),
    `Native${moduleName}Spec.java`
  );
  if (!javaFile) throw new Error('Codegen produced no Android Java spec');
  const java = readFileSync(javaFile, 'utf8');
  const javaName = java.match(/String NAME = "([^"]+)"/)?.[1];
  if (javaName !== moduleName) {
    errors.push(`Android spec NAME is ${javaName}, expected ${moduleName}`);
  }
  const javaMethods = [
    ...java.matchAll(/public abstract \S+ (\w+)\(([^)]*)\);/g),
  ].map(([, name, params]) => ({
    name,
    arity: params.trim() ? params.split(',').length : 0,
  }));
  const javaEmitters = new Set(
    [...java.matchAll(/protected final void (emit\w+)\(/g)].map((m) => m[1])
  );

  const kotlin = read(
    'android/src/main/java/com/compassheading',
    `${moduleName}Module.kt`
  );
  if (!kotlin.includes(`Native${moduleName}Spec(`)) {
    errors.push(`Kotlin module does not extend Native${moduleName}Spec`);
  }
  for (const { name, arity } of javaMethods) {
    const match = kotlin.match(new RegExp(`override fun ${name}\\(([^)]*)\\)`));
    if (!match) {
      errors.push(`Kotlin module does not override ${name}()`);
      continue;
    }
    const kotlinArity = match[1].trim() ? match[1].split(',').length : 0;
    if (kotlinArity !== arity) {
      errors.push(
        `Kotlin ${name}() takes ${kotlinArity} parameters; spec has ${arity}`
      );
    }
  }
  for (const [, emitter] of kotlin.matchAll(/\b(emitOn\w+)\(/g)) {
    if (!javaEmitters.has(emitter)) {
      errors.push(`Kotlin calls ${emitter}() which the spec does not define`);
    }
  }

  // iOS: selectors of the generated Objective-C protocol.
  const headerFile = findFile(path.join(out, 'ios'), `${specName}.h`);
  if (!headerFile) throw new Error('Codegen produced no iOS spec header');
  const header = readFileSync(headerFile, 'utf8');
  const protocol = header.match(
    new RegExp(
      `@protocol Native${moduleName}Spec <RCTBridgeModule, RCTTurboModule>([\\s\\S]*?)@end`
    )
  )?.[1];
  const base = header.match(
    new RegExp(`@interface Native${moduleName}SpecBase[\\s\\S]*?@end`)
  )?.[0];
  if (!protocol || !base) {
    throw new Error('Could not parse the generated iOS spec header');
  }

  const selectorOf = (declaration) => {
    const body = declaration.replace(/^-\s*\([^)]*\)\s*/, '');
    const parts = [...body.matchAll(/(\w+)\s*:/g)].map((m) => `${m[1]}:`);
    return parts.length ? parts.join('') : body.trim();
  };
  const declarations = (source) =>
    [...source.matchAll(/^-\s*\([^)]*\)[^;{]*/gm)].map((m) =>
      selectorOf(m[0].replace(/\s+/g, ' '))
    );

  const objc = read('ios', `${moduleName}.mm`);
  const implemented = new Set(declarations(objc));
  for (const selector of declarations(protocol)) {
    if (!implemented.has(selector)) {
      errors.push(`Objective-C module does not implement -${selector}`);
    }
  }
  const baseEmitters = new Set(
    declarations(base).filter((s) => s.startsWith('emit'))
  );
  for (const [, emitter] of objc.matchAll(/\[self (emitOn\w+):/g)) {
    if (!baseEmitters.has(`${emitter}:`)) {
      errors.push(
        `Objective-C calls ${emitter}: which the spec does not define`
      );
    }
  }
  const objcHeader = read('ios', `${moduleName}.h`);
  if (
    !new RegExp(
      `@interface ${moduleName}\\s*:\\s*Native${moduleName}SpecBase\\s*<\\s*Native${moduleName}Spec\\b`
    ).test(objcHeader)
  ) {
    errors.push(
      `${moduleName}.h must subclass Native${moduleName}SpecBase and adopt Native${moduleName}Spec`
    );
  }
  if (
    !objc.includes(
      `std::make_shared<facebook::react::Native${moduleName}SpecJSI>`
    )
  ) {
    errors.push(
      `${moduleName}.mm getTurboModule: must return Native${moduleName}SpecJSI`
    );
  }

  if (errors.length) {
    console.error('Codegen spec check failed:');
    for (const error of errors) console.error(`  - ${error}`);
    process.exitCode = 1;
  } else {
    console.log(
      `Codegen spec OK: ${javaMethods.length} methods and ${javaEmitters.size} events match the Android and iOS modules.`
    );
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}
