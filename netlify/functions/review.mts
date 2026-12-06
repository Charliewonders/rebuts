import type { Config, Context } from "@netlify/functions";
import { handleReview } from "../lib/handlers.ts";
import { blobsKV, gatewayEnv } from "../lib/blobs.ts";

export default (req: Request, context: Context) => handleReview(req, { kv: blobsKV(), env: gatewayEnv(), ip: context.ip });

export const config: Config = { path: "/api/review" };
