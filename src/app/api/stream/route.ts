import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { toWallHonoree } from "@/lib/dto";
import type { HonorEvent } from "@/lib/types";

export const dynamic = "force-dynamic";

const POLL_MS = 5000;
const HEARTBEAT_MS = 15000;

/**
 * GET /api/stream — Server-Sent Events for presentation mode.
 * Backed by Postgres polling (~5s): pushes each completed donation created
 * after the connection opened. Heartbeats keep proxies from closing the pipe;
 * the kiosk client auto-reconnects via native EventSource semantics.
 */
export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();
  let cursor = new Date();
  let closed = false;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let beatTimer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(data));
        } catch {
          cleanup();
        }
      };
      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (pollTimer) clearInterval(pollTimer);
        if (beatTimer) clearInterval(beatTimer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      send(`retry: 3000\n\n`);

      pollTimer = setInterval(async () => {
        if (closed) return;
        try {
          const fresh = await prisma.donation.findMany({
            where: { createdAt: { gt: cursor }, status: { in: ["PLEDGED", "PAID"] } },
            orderBy: { createdAt: "asc" },
            include: {
              honoree: { include: { _count: { select: { donations: true } } } },
            },
          });
          for (const d of fresh) {
            cursor = d.createdAt > cursor ? d.createdAt : cursor;
            const event: HonorEvent = {
              type: "honor",
              honoree: toWallHonoree(d.honoree),
              donorName: d.donorName,
              donationId: d.id,
              // first donation on the honoree == the brick-creating one
              isNewBrick: d.honoree._count.donations <= 1,
            };
            send(`event: honor\ndata: ${JSON.stringify(event)}\n\n`);
          }
        } catch (e) {
          console.error("SSE poll failed", e);
        }
      }, POLL_MS);

      beatTimer = setInterval(() => send(`: heartbeat\n\n`), HEARTBEAT_MS);

      req.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      closed = true;
      if (pollTimer) clearInterval(pollTimer);
      if (beatTimer) clearInterval(beatTimer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
