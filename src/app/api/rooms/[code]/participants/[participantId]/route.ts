import { NextResponse } from "next/server";
import {
  errorResponse,
  handleApiError,
  requireRoomParticipant,
} from "@/lib/api-helpers";
import { buildPublicRoomView } from "@/lib/auth";
import { updateRoom } from "@/lib/store";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ code: string; participantId: string }> }
) {
  try {
    const { code, participantId } = await context.params;
    const auth = await requireRoomParticipant(code);
    if (auth instanceof NextResponse) return auth;
    if (!auth.me.isOrganizer) {
      return errorResponse("Solo el organizador puede quitar participantes.", 403);
    }
    if (participantId === auth.me.id) {
      return errorResponse("No puedes eliminarte a ti mismo como organizador.");
    }

    let meAfter = auth.me;
    const updatedRoom = await updateRoom(code, (room) => {
      if (room.status !== "open") {
        throw new Error("ROOM_ALREADY_DRAWN");
      }
      room.participants = room.participants.filter(
        (p) => p.id !== participantId
      );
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ code: string; participantId: string }> }
) {
  try {
    const { code, participantId } = await context.params;
    const auth = await requireRoomParticipant(code);
    if (auth instanceof NextResponse) return auth;
    if (!auth.me.isOrganizer) {
      return errorResponse("Solo el organizador puede gestionar participantes.", 403);
    }

    const body = (await request.json().catch(() => null)) as {
      action?: "reset_pin";
    } | null;

    if (body?.action !== "reset_pin") {
      return errorResponse("Acción no válida.");
    }

    let meAfter = auth.me;
    const updatedRoom = await updateRoom(code, (room) => {
      const idx = room.participants.findIndex((p) => p.id === participantId);
      if (idx === -1) {
        throw new Error("Participante no encontrado.");
      }
      room.participants[idx] = {
        ...room.participants[idx],
        pinHash: null,
      };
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
