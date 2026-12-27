import {
  readFileSync,
  writeFileSync,
  existsSync,
  lstatSync,
  appendFileSync,
} from "node:fs";
import { parseProposal } from "../public/proposal.js";
import { digest, loadEntries } from "./entries.js";
import { pathToFileURL } from "node:url";

export function checkTarget({ path, base }, previous) {
  if (
    base === "new"
      ? previous !== null
      : previous === null || digest(previous) !== base
  ) {
    throw Error(
      "This term changed since editing began. Refresh the editor and compare with the current version.",
    );
  }
}
export function apply(body) {
  const proposal = parseProposal(body);
  const { path, raw, stage } = proposal;
  if (
    !lstatSync("glossary").isDirectory() ||
    !lstatSync("glossary/" + stage).isDirectory() ||
    (existsSync(path) && !lstatSync(path).isFile())
  )
    throw Error("Expected a regular glossary file");
  const previous = existsSync(path) ? readFileSync(path, "utf8") : null;
  checkTarget(proposal, previous);
  if (raw === previous) throw Error("Empty change");
  writeFileSync(path, raw, { flag: previous === null ? "wx" : "w" });
  loadEntries();
  return path;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { issue } = JSON.parse(
    readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"),
  );
  try {
    const path = apply(issue.body);
    appendFileSync(process.env.GITHUB_OUTPUT, "path=" + path + "\n");
  } catch {
    console.error("Invalid, stale or unchanged dictionary proposal.");
    process.exitCode = 1;
  }
}
