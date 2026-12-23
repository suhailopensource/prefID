import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { nodeResolve } from "@rollup/plugin-node-resolve";
import { rollup } from "rollup";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const app = realpathSync(mkdtempSync(join(tmpdir(), "prefid-bundle-")));

try {
  // Bundlers read `sideEffects` from installed packages, so the build is copied
  // into node_modules. Importing "prefid" from this repo would skip that check.
  const installed = join(app, "node_modules", "prefid");
  mkdirSync(installed, { recursive: true });
  cpSync(join(root, "package.json"), join(installed, "package.json"));
  cpSync(join(root, "dist"), join(installed, "dist"), { recursive: true });

  const input = join(app, "entry.mjs");
  const file = join(app, "out.mjs");
  writeFileSync(input, 'export { id } from "prefid";\n');

  const bundle = await rollup({
    input,
    external: [/^node:/],
    plugins: [nodeResolve({ exportConditions: ["node"] })],
  });
  await bundle.write({ file, format: "es" });
  await bundle.close();

  // Newer Node versions have globalThis.crypto, which hides a missing setup.
  delete globalThis.crypto;
  const { id } = await import(pathToFileURL(file).href);
  const uid = id("user");
  if (!/^user_[0-9A-Za-z]+$/.test(uid)) {
    throw new Error(`smoke failed: unexpected id ${uid}`);
  }
  console.log(
    `✅ prefid bundle smoke passed on Node ${process.versions.node} — ${uid}`,
  );
} finally {
  rmSync(app, { recursive: true, force: true });
}
