/**
 * One-time (idempotent) seed of the `problems` table from the LeetCode CSV
 * dataset. Run the 0002_problems_and_recommendations.sql migration in
 * Supabase first, then from the `web/` directory:
 *
 *   npm run seed:problems
 *   (or: npx tsx scripts/seed-problems.ts)
 *
 * ts-node was tried first per spec but hits a real ERR_UNKNOWN_FILE_EXTENSION
 * incompatibility with Node 22's ESM loader when the entry file itself is
 * .ts (reproduced with both `ts-node script.ts` and `node -r ts-node/register
 * script.ts`) — tsx (esbuild-based) runs it with zero config changes needed.
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in
 * web/.env.local — loaded manually here since this runs outside Next.js
 * (which only auto-loads .env.local for its own dev/build/start process).
 */
import * as fs from "node:fs";
import * as path from "node:path";
import * as dotenv from "dotenv";
import { parse } from "csv-parse/sync";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: path.resolve(__dirname, "../.env.local") });

const CSV_PATH = path.resolve(__dirname, "../data/leetcode_dataset_-_lc.csv");
const BATCH_SIZE = 250;

interface CsvRow {
  id: string;
  title: string;
  description: string;
  is_premium: string;
  difficulty: string;
  acceptance_rate: string;
  url: string;
  companies: string;
  related_topics: string;
  asked_by_faang: string;
}

interface ProblemRow {
  id: number;
  title: string;
  description: string;
  difficulty: string;
  topics: string[];
  url: string;
  acceptance_rate: number | null;
  asked_by_faang: boolean;
  companies: string[];
}

/** "A, B, ,C" -> ["A", "B", "C"] — trims and drops empty entries. */
function splitList(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function toProblemRow(row: CsvRow): ProblemRow {
  const acceptanceRate = Number.parseFloat(row.acceptance_rate);
  return {
    id: Number.parseInt(row.id, 10),
    title: row.title,
    description: row.description,
    difficulty: row.difficulty,
    topics: splitList(row.related_topics),
    url: row.url,
    acceptance_rate: Number.isFinite(acceptanceRate) ? acceptanceRate : null,
    asked_by_faang: row.asked_by_faang === "1",
    companies: splitList(row.companies),
  };
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in web/.env.local"
    );
  }

  console.log(`Reading ${CSV_PATH}`);
  const csvText = fs.readFileSync(CSV_PATH, "utf-8");
  const rows: CsvRow[] = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    relax_quotes: true,
  });
  console.log(`Parsed ${rows.length} rows`);

  const nonPremium = rows.filter((r) => r.is_premium !== "1");
  console.log(`Filtered to ${nonPremium.length} non-premium rows`);

  const problems = nonPremium.map(toProblemRow);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  let upserted = 0;
  for (let i = 0; i < problems.length; i += BATCH_SIZE) {
    const batch = problems.slice(i, i + BATCH_SIZE);
    const { error } = await supabase.from("problems").upsert(batch, { onConflict: "id" });
    if (error) {
      throw new Error(
        `Upsert failed on batch starting at row ${i}: ${error.message} (code ${error.code})`
      );
    }
    upserted += batch.length;
    console.log(`Upserted ${upserted}/${problems.length}`);
  }

  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
