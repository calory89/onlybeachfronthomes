/* Builds public/index.html from src/template.html + src/data.js */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const tmpl = fs.readFileSync(path.join(root, "src/template.html"), "utf8");
const data = fs.readFileSync(path.join(root, "src/data.js"), "utf8");

if (!tmpl.includes("/*__DATA__*/")) {
  console.error("src/template.html has lost its /*__DATA__*/ placeholder");
  process.exit(1);
}
const out = tmpl.replace("/*__DATA__*/", () => data);
fs.mkdirSync(path.join(root, "public"), { recursive: true });
fs.writeFileSync(path.join(root, "public/index.html"), out);
console.log(`built public/index.html — ${(out.length / 1024).toFixed(0)} KB`);
