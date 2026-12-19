import { NextResponse } from "next/server";
import { getSessionForRoom } from "./auth";
import { getRoom, StorageConfigError } from "./store";
import type { ParticipantRecord, RoomRecord } from "./types";

export function errorResponse(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function handleApiError(err: unknown) {
  if (err instanceof StorageConfigError) {
    return errorResponse(err.message, 503);
  }
  if (err instanceof Error) {
    if (err.message === "ROOM_NOT_FOUND") {
      return errorResponse("No encontramos una sala con ese código.", 404);
    }
    if (err.message === "PIN_MISMATCH") {
      return errorResponse(
        "PIN incorrecto para ese nombre. Si lo olvidaste, pide al organizador que lo restablezca.",
        401
      );
    }
    if (err.message === "ROOM_CLOSED_FOR_NEW") {
      return errorResponse(
        "El sorteo ya se realizó. Solo pueden entrar participantes ya registrados.",
        403
      );
    }
    if (err.message === "ROOM_ALREADY_DRAWN") {
      return errorResponse("El sorteo de esta sala ya se realizó.", 409);
    }
    if (err.message === "NOT_ENOUGH_PARTICIPANTS") {
      return errorResponse(
        "Se necesitan al menos 3 participantes activos para hacer el sorteo.",
        400
      );
    }
    if (err.message === "DUPLICATE_PARTICIPANT") {
      return errorResponse("Ya existe un participante con ese nombre en la sala.", 409);
    }
    if (err.message === "FORBIDDEN_ORGANIZER") {
      return errorResponse("Solo el organizador de la sala puede hacer esto.", 403);
    }
    return errorResponse(err.message, 400);
  }
  return errorResponse("Ocurrió un error inesperado.", 500);
}

export async function requireRoomParticipant(roomCode: string): Promise<{
  room: RoomRecord;
  me: ParticipantRecord;
} | NextResponse> {
  const session = await getSessionForRoom(roomCode);
  if (!session) {
    return errorResponse("Tu sesión expiró o no has iniciado sesión en esta sala.", 401);
  }
  const room = await getRoom(roomCode);
  if (!room) {
    return errorResponse("La sala no existe.", 404);
  }
  const me = room.participants.find((p) => p.id === session.participantId);
  if (!me) {
    return errorResponse("Ya no formas parte de esta sala.", 401);
  }
  return { room, me };
}

export function isValidPin(pin: unknown): pin is string {
  return typeof pin === "string" && /^\d{4}$/.test(pin.trim());
}
