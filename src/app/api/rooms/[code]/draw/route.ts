import { NextResponse } from "next/server";
import {
  errorResponse,
  handleApiError,
  requireRoomParticipant,
} from "@/lib/api-helpers";
import { buildPublicRoomView } from "@/lib/auth";
import { buildSecretSantaAssignments } from "@/lib/draw";
import { updateRoom } from "@/lib/store";

export async function POST(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const auth = await requireRoomParticipant(code);
    if (auth instanceof NextResponse) return auth;
    if (!auth.me.isOrganizer) {
      return errorResponse("Solo el organizador puede iniciar el sorteo.", 403);
    }

    let meAfter = auth.me;
    const updatedRoom = await updateRoom(code, (room) => {
      if (room.status !== "open") {
        throw new Error("ROOM_ALREADY_DRAWN");
      }
      const activeIds = room.participants
        .filter((p) => p.isParticipating)
        .map((p) => p.id);

      if (activeIds.length < 3) {
        throw new Error("NOT_ENOUGH_PARTICIPANTS");
      }

      room.assignments = buildSecretSantaAssignments(activeIds);
      room.status = "drawn";
      room.drawnAt = new Date().toISOString();
      meAfter =
        room.participants.find((p) => p.id === auth.me.id) ?? auth.me;
      return room;
    });

    return NextResponse.json({
      ok: true,
      room: buildPublicRoomView(updatedRoom, meAfter),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
