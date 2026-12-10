// Prints the columns of the configured SharePoint list with their internal names,
// and checks that the app registration can reach it.
// Usage: npx tsx --env-file=.env scripts/sharepoint-columns.ts

import { graphRequest, sharePointListPath } from "../services/graphClient";

type Column = { name: string; displayName: string; readOnly: boolean; hidden: boolean; [type: string]: unknown };

const TYPE_KEYS = ["text", "dateTime", "hyperlinkOrPicture", "number", "choice", "boolean", "personOrGroup", "lookup"];

async function main() {
  const { value } = await graphRequest<{ value: Column[] }>(`${sharePointListPath()}/columns`);
  const editable = value.filter((c) => !c.readOnly && !c.hidden);

  console.log("Display name".padEnd(30), "Internal name".padEnd(30), "Type");
  for (const c of editable) {
    const type = TYPE_KEYS.find((k) => k in c) ?? "?";
    console.log(c.displayName.padEnd(30), c.name.padEnd(30), type);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
