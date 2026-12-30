import { processPending, runDailyBilling } from "./lib/automation/engine";

// Built-in job runner: use this, or Trigger.dev (trigger/jobs.ts). Several workers can run side by side.
let stopping = false;
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => { stopping = true; });

console.log("Worker started");
let lastDaily = 0;
while (!stopping) {
  try {
    if (Date.now() - lastDaily > 3600_000) { await runDailyBilling(); lastDaily = Date.now(); }
    const n = await processPending();
    if (n) console.log(`${new Date().toISOString()} processed ${n} event(s)`);
  } catch (e) { console.error("Worker error:", e instanceof Error ? e.message : e); }
  await new Promise((r) => setTimeout(r, 1500));
}
console.log("Worker stopped");
