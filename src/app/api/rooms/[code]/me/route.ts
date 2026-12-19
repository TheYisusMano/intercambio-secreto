import { NextResponse } from "next/server";
import { handleApiError, requireRoomParticipant } from "@/lib/api-helpers";
import { buildPublicRoomView } from "@/lib/auth";
import { updateRoom } from "@/lib/store";
import type { ParticipantRecord } from "@/lib/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const auth = await requireRoomParticipant(code);
    if (auth instanceof NextResponse) return auth;

    const body = (await request.json().catch(() => null)) as {
      wishlist?: string;
      hasRevealed?: boolean;
    } | null;

    let updatedMe: ParticipantRecord | null = null;

    const updatedRoom = await updateRoom(code, (room) => {
      const idx = room.participants.findIndex((p) => p.id === auth.me.id);
      if (idx === -1) {
        throw new Error("Participante no encontrado.");
      }
      const current = room.participants[idx];
      const next: ParticipantRecord = {
        ...current,
        wishlist:
          typeof body?.wishlist === "string"
            ? body.wishlist.trim().slice(0, 280)
            : current.wishlist,
        hasRevealed:
          body?.hasRevealed === true && room.status !== "open"
            ? true
            : current.hasRevealed,
      };
      room.participants[idx] = next;
      updatedMe = next;
      return room;
    });

    return NextResponse.json({
      ok: true,
      room: buildPublicRoomView(updatedRoom, updatedMe ?? auth.me),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
