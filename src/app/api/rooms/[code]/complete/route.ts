import { NextResponse } from "next/server";
import {
  errorResponse,
  handleApiError,
  requireRoomParticipant,
} from "@/lib/api-helpers";
import { buildPublicRoomView } from "@/lib/auth";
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
      return errorResponse("Solo el organizador puede cerrar el evento.", 403);
    }

    let meAfter = auth.me;
    const updatedRoom = await updateRoom(code, (room) => {
      if (room.status === "open") {
        throw new Error("Primero debes realizar el sorteo.");
      }
      room.status = "completed";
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
