import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-helpers";
import { buildPublicRoomView, getSessionForRoom } from "@/lib/auth";
import { getRoom } from "@/lib/store";
import { normalizeRoomCode } from "@/lib/utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const normCode = normalizeRoomCode(code);
    const room = await getRoom(normCode);
    if (!room) {
      return NextResponse.json(
        { error: "No encontramos una sala con ese código." },
        { status: 404 }
      );
    }

    const session = await getSessionForRoom(normCode);
    if (session) {
      const me = room.participants.find((p) => p.id === session.participantId);
      if (me) {
        return NextResponse.json({
          authenticated: true,
          room: buildPublicRoomView(room, me),
        });
      }
    }

    return NextResponse.json({
      authenticated: false,
      roomInfo: {
        code: room.code,
        name: room.name,
        budget: room.budget,
        eventDate: room.eventDate,
        description: room.description,
        status: room.status,
        participantCount: room.participants.length,
        pendingClaimNames: room.participants
          .filter((p) => p.pinHash === null)
          .map((p) => p.name),
        registeredNames: room.participants
          .filter((p) => p.pinHash !== null)
          .map((p) => p.name),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
