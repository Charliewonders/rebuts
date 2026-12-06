import type { Config, Context } from "@netlify/functions";
import { handleShare } from "../lib/handlers.ts";
import { blobsKV, gatewayEnv } from "../lib/blobs.ts";

export default (req: Request, context: Context) => handleShare(req, { kv: blobsKV(), env: gatewayEnv(), ip: context.ip });

export const config: Config = { path: ["/api/share", "/api/share/:id"] };
