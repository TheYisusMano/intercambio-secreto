import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  errorResponse,
  handleApiError,
  requireRoomParticipant,
} from "@/lib/api-helpers";
import { getThreadId } from "@/lib/draw";
import { appendChatMessage, listChatMessages } from "@/lib/store";
import type { ChatThreadView, RoomRecord, SenderRole } from "@/lib/types";

function resolveUserThreads(room: RoomRecord, myId: string) {
  const receiverId = room.assignments[myId];
  const giverEntry = Object.entries(room.assignments).find(
    ([, rId]) => rId === myId
  );
  const giverId = giverEntry ? giverEntry[0] : undefined;

  const receiver = receiverId
    ? room.participants.find((p) => p.id === receiverId) ?? null
    : null;

  return {
    giving: receiver
      ? {
          threadId: getThreadId(myId, receiver.id),
          receiver,
        }
      : null,
    receiving: giverId
      ? {
          threadId: getThreadId(giverId, myId),
        }
      : null,
  };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const auth = await requireRoomParticipant(code);
    if (auth instanceof NextResponse) return auth;

    if (auth.room.status === "open") {
      return NextResponse.json({ threads: [] });
    }
    if (!auth.me.isParticipating) {
      return NextResponse.json({ threads: [] });
    }

    const resolved = resolveUserThreads(auth.room, auth.me.id);
    const canSend = auth.room.status === "drawn";
    const threads: ChatThreadView[] = [];

    if (resolved.giving) {
      const msgs = await listChatMessages(
        auth.room.code,
        resolved.giving.threadId
      );
      threads.push({
        kind: "giving",
        threadId: resolved.giving.threadId,
        myRole: "GIVER",
        counterpartLabel: resolved.giving.receiver.name,
        counterpartAvatarColor: resolved.giving.receiver.avatarColor,
        counterpartWishlist: resolved.giving.receiver.wishlist || null,
        canSend,
        messages: msgs.map((m) => ({
          id: m.id,
          senderRole: m.senderRole,
          isMine: m.senderRole === "GIVER",
          content: m.content,
          createdAt: m.createdAt,
        })),
      });
    }

    if (resolved.receiving) {
      const msgs = await listChatMessages(
        auth.room.code,
        resolved.receiving.threadId
      );
      threads.push({
        kind: "receiving",
        threadId: resolved.receiving.threadId,
        myRole: "RECEIVER",
        counterpartLabel: "Tu Amigo Secreto",
        counterpartAvatarColor: null,
        counterpartWishlist: null,
        canSend,
        messages: msgs.map((m) => ({
          id: m.id,
          senderRole: m.senderRole,
          isMine: m.senderRole === "RECEIVER",
          content: m.content,
          createdAt: m.createdAt,
        })),
      });
    }

    return NextResponse.json({ threads });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const auth = await requireRoomParticipant(code);
    if (auth instanceof NextResponse) return auth;

    if (auth.room.status === "open") {
      return errorResponse("El chat se habilita después de hacer el sorteo.", 400);
    }
    if (auth.room.status === "completed") {
      return errorResponse("La sala finalizó; el chat es de solo lectura.", 403);
    }
    if (!auth.me.isParticipating) {
      return errorResponse("No participas en el sorteo de esta sala.", 403);
    }

    const body = (await request.json().catch(() => null)) as {
      kind?: "giving" | "receiving";
      content?: string;
    } | null;

    const kind = body?.kind;
    const content = (body?.content ?? "").trim();

    if (kind !== "giving" && kind !== "receiving") {
      return errorResponse("Conversación no válida.");
    }
    if (content.length < 1 || content.length > 800) {
      return errorResponse("El mensaje debe tener entre 1 y 800 caracteres.");
    }

    const resolved = resolveUserThreads(auth.room, auth.me.id);
    const targetThreadId =
      kind === "giving"
        ? resolved.giving?.threadId
        : resolved.receiving?.threadId;

    if (!targetThreadId) {
      return errorResponse("No encontramos esa conversación.", 404);
    }

    const senderRole: SenderRole = kind === "giving" ? "GIVER" : "RECEIVER";
    const saved = await appendChatMessage(auth.room.code, {
      id: randomUUID(),
      threadId: targetThreadId,
      senderRole,
      content,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        ok: true,
        message: {
          id: saved.id,
          senderRole: saved.senderRole,
          isMine: true,
          content: saved.content,
          createdAt: saved.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
