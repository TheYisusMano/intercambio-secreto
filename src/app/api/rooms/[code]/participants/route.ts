import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  errorResponse,
  handleApiError,
  requireRoomParticipant,
} from "@/lib/api-helpers";
import { buildPublicRoomView } from "@/lib/auth";
import { updateRoom } from "@/lib/store";
import type { ParticipantRecord } from "@/lib/types";
import { nameKey, normalizeName, pickAvatarColor } from "@/lib/utils";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const auth = await requireRoomParticipant(code);
    if (auth instanceof NextResponse) return auth;
    if (!auth.me.isOrganizer) {
      return errorResponse("Solo el organizador de la sala puede agregar participantes.", 403);
    }

    const body = (await request.json().catch(() => null)) as {
      name?: string;
    } | null;

    const cleanName = normalizeName(body?.name ?? "");
    if (cleanName.length < 2 || cleanName.length > 50) {
      return errorResponse("Escribe un nombre válido (entre 2 y 50 caracteres).");
    }

    let meAfter = auth.me;
    const updatedRoom = await updateRoom(code, (room) => {
      if (room.status !== "open") {
        throw new Error("ROOM_ALREADY_DRAWN");
      }
      const key = nameKey(cleanName);
      if (room.participants.some((p) => nameKey(p.name) === key)) {
        throw new Error("DUPLICATE_PARTICIPANT");
      }

      const added: ParticipantRecord = {
        id: randomUUID(),
        name: cleanName,
        pinHash: null,
        isOrganizer: false,
        isParticipating: true,
        wishlist: "",
        hasRevealed: false,
        avatarColor: pickAvatarColor(cleanName),
        joinedAt: new Date().toISOString(),
      };
      room.participants.push(added);
      meAfter =
        room.participants.find((p) => p.id === auth.me.id) ?? auth.me;
      return room;
    });

    return NextResponse.json(
      { ok: true, room: buildPublicRoomView(updatedRoom, meAfter) },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
