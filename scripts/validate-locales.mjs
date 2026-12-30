// Checks src/locales: every language translates the same texts, uses the same {values} and [links], and holds nothing the site no longer says.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { guides } from "../src/data/guides.ts";

const failures = [];
const files = (await readdir("src/locales")).filter(name => name.endsWith(".json"));
const locales = await Promise.all(files.map(async name => [name, JSON.parse(await readFile(`src/locales/${name}`, "utf8"))]));

const source = (await Promise.all((await readdir("src", { recursive: true }))
  .filter(name => /\.(astro|ts|mjs)$/.test(name)).map(name => readFile(join("src", name), "utf8")))).join("\n");
// Passed to t() from data rather than written there.
const fromData = new Set(guides.map(({ name }) => name));
const used = text => fromData.has(text) || source.includes(JSON.stringify(text).replaceAll("\u00a0", "\\u00a0"));

const all = new Set(locales.flatMap(([, texts]) => Object.keys(texts)));
const values = text => new Set(text.match(/\{\w+\}/g));
for (const text of all) {
  if (!used(text)) failures.push(`"${text}" is translated but no longer on the site`);
  for (const [name, texts] of locales) {
    const translation = texts[text];
    if (typeof translation !== "string" || !translation.trim()) { failures.push(`${name}: no translation of "${text}"`); continue; }
    const known = values(text);
    for (const value of values(translation)) if (!known.has(value)) failures.push(`${name}: unknown ${value} in "${translation}"`);
    // Every value must be shown.
    for (const value of known) if (!translation.includes(value)) failures.push(`${name}: ${value} is missing from "${translation}"`);
    for (const mark of ["[", "]", "**"]) if (text.split(mark).length !== translation.split(mark).length) failures.push(`${name}: ${mark} differs in "${translation}"`);
  }
}
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else console.log(`Validated ${all.size} texts in ${files.length} translations.`);
