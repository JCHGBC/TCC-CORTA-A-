/**
 * Preparação dos testes (executor nativo do Node.js).
 *
 * 1. Resolve o atalho "@/" e os imports sem extensão do código em src/.
 * 2. Converte o TypeScript de src/ com o próprio compilador do projeto.
 * 3. Troca o Firebase pelo banco de dados simulado, APENAS nos testes.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const src = new URL("../../src/", import.meta.url);

const mocks = {
  "firebase/app": new URL("../mocks/firebase-app.mjs", import.meta.url).href,
  "firebase/auth": new URL("../mocks/firebase-auth.mjs", import.meta.url).href,
  "firebase/firestore": new URL("../mocks/firebase-firestore.mjs", import.meta.url).href,
};

function findSource(url) {
  const path = fileURLToPath(url);
  for (const candidate of [path, `${path}.ts`, `${path}/index.ts`]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return pathToFileURL(candidate).href;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (mocks[specifier]) return { url: mocks[specifier], shortCircuit: true };

    let target = null;
    if (specifier.startsWith("@/")) target = new URL(specifier.slice(2), src);
    else if (specifier.startsWith(".") && context.parentURL?.startsWith(src.href)) {
      target = new URL(specifier, context.parentURL);
    }

    const url = target && findSource(target);
    if (url) return { url, shortCircuit: true };

    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (!url.startsWith(src.href) || !url.endsWith(".ts")) return nextLoad(url, context);

    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), {
      fileName: fileURLToPath(url),
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    return { format: "module", source: outputText, shortCircuit: true };
  },
});
