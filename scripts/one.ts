// npm run one -- 3
// Makes one guide for test customer number N (1 to 20) and prints it whole, with what the
// checks did and what it cost. For looking at a single guide closely; saves nothing.
import { existsSync } from "node:fs";
import { TEST_CUSTOMERS } from "@/data/test-customers";
import { makeGuide } from "@/lib/pipeline/run";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

async function main() {
  const n = Number(process.argv[2] ?? 1);
  const answers = TEST_CUSTOMERS[n - 1];
  if (!answers) throw new Error(`no test customer ${n} (there are ${TEST_CUSTOMERS.length})`);
  const g = await makeGuide(answers);
  console.log(JSON.stringify({ answers }, null, 1));
  console.log(`\nWRITER ${g.writer}${g.fallback ? ` (fallback: ${g.fallback})` : ""}  model ${g.model}  ${(g.ms / 1000).toFixed(1)} s`);
  console.log("USAGE", JSON.stringify(g.usage));
  console.log("CHECKS", JSON.stringify(g.checks, null, 1));
  console.log("SAFETY", JSON.stringify(g.safetyLines), "removed", JSON.stringify(g.removedTipIds));
  console.log(`\n${g.title}\n${g.intro}\n`);
  for (let day = 1; day <= 7; day++) {
    console.log(`Day ${day}: ${g.focus[day] ?? ""}`);
    for (const i of g.items.filter((x) => x.day === day)) {
      console.log(`  ${i.when}  ${i.what}  [${i.tipId} <- ${i.answerKey}]\n         how: ${i.how}\n         because: ${i.because}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
