import { schedules, task } from "@trigger.dev/sdk";
import { processPending, runDailyBilling } from "../src/lib/automation/engine";

/** Started by the app right after something happens. */
export const processEvents = task({ id: "process-events", run: async () => ({ processed: await processPending() }) });

/** Safety net: retries, and anything the direct trigger missed. */
export const sweep = schedules.task({ id: "sweep-events", cron: "* * * * *", run: async () => ({ processed: await processPending() }) });

export const overdue = schedules.task({ id: "mark-overdue", cron: "5 0 * * *", run: runDailyBilling });
