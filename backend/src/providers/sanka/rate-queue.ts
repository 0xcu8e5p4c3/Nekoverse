import PQueue from "p-queue";
import { config } from "../../config";

// One shared queue for every Sanka provider adapter.
// Default is 30/minute, below the documented visible limit of 45/minute.
export const sankaQueue = new PQueue({
  concurrency: 4,
  intervalCap: config.SANKA_RATE_LIMIT_PER_MINUTE,
  interval: 60_000
});
