import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse, handleApiError, isValidPin } from "@/lib/api-helpers";
import { buildPublicRoomView, setSessionCookie } from "@/lib/auth";
import { generateRoomCode, hashPin } from "@/lib/crypto";
import { createRoom } from "@/lib/store";
import type { ParticipantRecord, RoomRecord } from "@/lib/types";
import { normalizeName, pickAvatarColor } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      roomName?: string;
      organizerName?: string;
      pin?: string;
      budget?: string;
      eventDate?: string;
      description?: string;
      isParticipating?: boolean;
    } | null;

    const roomName = normalizeName(body?.roomName ?? "");
    const organizerName = normalizeName(body?.organizerName ?? "");
    const pin = typeof body?.pin === "string" ? body.pin.trim() : "";

    if (roomName.length < 2 || roomName.length > 80) {
      return errorResponse("Escribe un nombre para la sala (entre 2 y 80 caracteres).");
    }
    if (organizerName.length < 2 || organizerName.length > 50) {
      return errorResponse("Escribe tu nombre (entre 2 y 50 caracteres).");
    }
    if (!isValidPin(pin)) {
      return errorResponse("El PIN debe tener exactamente 4 dígitos numéricos.");
    }

    const organizerId = randomUUID();
    const now = new Date().toISOString();
    const organizer: ParticipantRecord = {
      id: organizerId,
      name: organizerName,
      pinHash: hashPin(pin),
      isOrganizer: true,
      isParticipating: body?.isParticipating !== false,
      wishlist: "",
      hasRevealed: false,
      avatarColor: pickAvatarColor(organizerName),
      joinedAt: now,
    };

    const budget = normalizeName(body?.budget ?? "").slice(0, 40) || null;
    const eventDate = normalizeName(body?.eventDate ?? "").slice(0, 40) || null;
    const description =
      (body?.description ?? "").trim().slice(0, 240) || null;

    let createdRoom: RoomRecord | null = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = generateRoomCode(6);
      const room: RoomRecord = {
        code,
        name: roomName,
        budget,
        eventDate,
        description,
        status: "open",
        createdAt: now,
        drawnAt: null,
        organizerParticipantId: organizerId,
        participants: [organizer],
        assignments: {},
      };
      try {
        createdRoom = await createRoom(room);
        break;
      } catch (err) {
        if (err instanceof Error && err.message === "ROOM_CODE_COLLISION") {
          continue;
        }
        throw err;
      }
    }

    if (!createdRoom) {
      return errorResponse("No se pudo generar un código único. Intenta de nuevo.", 500);
    }

    await setSessionCookie(createdRoom.code, organizer.id);

    return NextResponse.json(
      {
        ok: true,
        code: createdRoom.code,
        room: buildPublicRoomView(createdRoom, organizer),
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
