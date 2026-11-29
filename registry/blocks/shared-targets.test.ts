import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Variants of one stock family install files to the same target (recipe 3, "Variants of one stock
// family share component paths"), and the block added last wins each file it writes. So whichever
// order they are added in, a file that imports a shared target must still compile against every
// block's version of that target: each version keeps a compatible API (the same props, or more
// optional ones). This compiles every such importer against every other block's version.

interface CatalogFile {
  path: string;
  target?: string;
}
interface CatalogItem {
  name: string;
  files: CatalogFile[];
}

const BLOCKS = path.resolve("registry/blocks");
const catalog = JSON.parse(readFileSync(path.join(BLOCKS, "registry.json"), "utf8")) as {
  items: CatalogItem[];
};

/** A block's file by its path inside the block (`page.tsx`, `components/nav-user.tsx`). */
const local = (item: CatalogItem, file: CatalogFile) => file.path.slice(item.name.length + 1);
const source = (file: CatalogFile) => readFileSync(path.join(BLOCKS, file.path), "utf8");

/** Every target two or more blocks write, with each block's file for it. */
function sharedTargets() {
  const byTarget = new Map<string, { item: CatalogItem; file: CatalogFile }[]>();
  for (const item of catalog.items) {
    for (const file of item.files) {
      if (!file.target) continue;
      byTarget.set(file.target, [...(byTarget.get(file.target) ?? []), { item, file }]);
    }
  }
  return [...byTarget].filter(([, writers]) => writers.length > 1);
}

/** Whether `text` (at `from` inside its block) imports the block file at `to`, relatively. */
function importsFile(text: string, from: string, to: string) {
  for (const [, specifier] of text.matchAll(/from "(\.{1,2}\/[^"]+)"/g)) {
    const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(from), specifier));
    if (resolved === to.replace(/\.tsx?$/, "")) return true;
  }
  return false;
}

interface Case {
  name: string;
  /** The virtual block: its files by path inside the block, the shared one swapped. */
  files: Map<string, string>;
  /** The importer to compile. */
  consumer: string;
}

function cases(): Case[] {
  const all: Case[] = [];
  for (const [target, writers] of sharedTargets()) {
    for (const { item: owner, file: ownFile } of writers) {
      const shared = local(owner, ownFile);
      const consumers = owner.files.filter((file) =>
        importsFile(source(file), local(owner, file), shared),
      );
      for (const { item: other, file: otherFile } of writers) {
        if (other === owner) continue;
        for (const consumer of consumers) {
          const files = new Map(owner.files.map((file) => [local(owner, file), source(file)]));
          files.set(shared, source(otherFile));
          all.push({
            name: `${owner.name} ${local(owner, consumer)} with ${other.name}'s ${target}`,
            files,
            consumer: local(owner, consumer),
          });
        }
      }
    }
  }
  return all;
}

function compile(all: Case[]) {
  const configFile = ts.readConfigFile(path.resolve("tsconfig.json"), ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(configFile.config, ts.sys, process.cwd());
  const virtual = new Map<string, string>();
  const roots: { name: string; file: string }[] = [];
  all.forEach((c, index) => {
    const dir = path.join(BLOCKS, "__shared-targets__", String(index)).replace(/\\/g, "/");
    for (const [file, text] of c.files) virtual.set(`${dir}/${file}`, text);
    roots.push({ name: c.name, file: `${dir}/${c.consumer}` });
  });
  const host = ts.createCompilerHost({ ...options, noEmit: true });
  const normal = (file: string) => file.replace(/\\/g, "/");
  const { fileExists, readFile, getSourceFile } = host;
  const virtualDirs = new Set(
    [...virtual.keys()].flatMap((file) => {
      const dirs: string[] = [];
      for (let dir = path.posix.dirname(file); dir.length > BLOCKS.length; ) {
        dirs.push(dir);
        dir = path.posix.dirname(dir);
      }
      return dirs;
    }),
  );
  host.directoryExists = (dir) => virtualDirs.has(normal(dir)) || ts.sys.directoryExists(dir);
  host.fileExists = (file) => virtual.has(normal(file)) || fileExists.call(host, file);
  host.readFile = (file) => virtual.get(normal(file)) ?? readFile.call(host, file);
  host.getSourceFile = (file, language, ...rest) => {
    const text = virtual.get(normal(file));
    return text === undefined
      ? getSourceFile.call(host, file, language, ...rest)
      : ts.createSourceFile(file, text, language, true);
  };
  const program = ts.createProgram({
    rootNames: roots.map((root) => root.file),
    options: { ...options, noEmit: true, incremental: false },
    host,
  });
  return roots.flatMap(({ name, file }) =>
    ts
      .getPreEmitDiagnostics(program, program.getSourceFile(file))
      .filter((d) => d.file && normal(d.file.fileName) === file)
      .map((d) => `${name}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`),
  );
}

describe("shared block targets", () => {
  it("lists the targets several blocks write", () => {
    expect(sharedTargets().map(([target]) => target)).toContain("@components/nav-projects.tsx");
  });

  it("compiles every importer of a shared target against every block's version of it", () => {
    const all = cases();
    expect(all.length).toBeGreaterThan(0);
    expect(compile(all)).toEqual([]);
  }, 300_000);
});
