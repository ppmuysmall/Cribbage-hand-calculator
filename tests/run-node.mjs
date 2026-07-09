import { runScoringTests } from "./cribbage.test.js";

const summary = runScoringTests();

for (const result of summary.results) {
  const marker = result.passed ? "PASS" : "FAIL";
  const detail = result.passed ? "" : ` - ${result.error}`;
  console.log(`${marker} ${result.name}${detail}`);
}

if (summary.failed > 0) {
  throw new Error(`${summary.failed} scoring test(s) failed.`);
}

console.log(`${summary.passed} scoring tests passed.`);
