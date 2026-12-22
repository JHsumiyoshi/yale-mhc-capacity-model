// Converts the R model's CSV outputs into JSON for the website. Usage: node tools/csv2json.js <R outputs dir> <site data dir>
const fs = require("fs"), path = require("path");
function parse(txt) {
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"' && txt[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && txt[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  const h = rows.shift();
  return rows.filter(r => r.length === h.length).map(r => Object.fromEntries(h.map((k, j) => {
    const v = r[j]; if (v === "NA" || v === "") return [k, null];
    if (v === "TRUE") return [k, true]; if (v === "FALSE") return [k, false];
    const n = Number(v); return [k, isNaN(n) ? v : n];
  })));
}
module.exports = parse;
if (require.main === module) {
  const [src, dst] = process.argv.slice(2);
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src).filter(f => f.endsWith(".csv"))) {
    fs.writeFileSync(path.join(dst, f.replace(".csv", ".json")), JSON.stringify(parse(fs.readFileSync(path.join(src, f), "utf8"))));
  }
}
