import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse, handleApiError, isValidPin } from "@/lib/api-helpers";
import { buildPublicRoomView, setSessionCookie } from "@/lib/auth";
import { hashPin, verifyPin } from "@/lib/crypto";
import { updateRoom } from "@/lib/store";
import type { ParticipantRecord } from "@/lib/types";
import {
  nameKey,
  normalizeName,
  normalizeRoomCode,
  pickAvatarColor,
} from "@/lib/utils";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const normCode = normalizeRoomCode(code);
    const body = (await request.json().catch(() => null)) as {
      name?: string;
      pin?: string;
      wishlist?: string;
    } | null;

    const cleanName = normalizeName(body?.name ?? "");
    const pin = typeof body?.pin === "string" ? body.pin.trim() : "";
    const wishlist = (body?.wishlist ?? "").trim().slice(0, 280);

    if (cleanName.length < 2 || cleanName.length > 50) {
      return errorResponse("Escribe tu nombre (entre 2 y 50 caracteres).");
    }
    if (!isValidPin(pin)) {
      return errorResponse("Tu PIN debe tener exactamente 4 dígitos.");
    }

    let enteredParticipant: ParticipantRecord | null = null;
    let isNew = false;

    const updatedRoom = await updateRoom(normCode, (room) => {
      const targetKey = nameKey(cleanName);
      const existingIdx = room.participants.findIndex(
        (p) => nameKey(p.name) === targetKey
      );

      if (existingIdx !== -1) {
        const existing = room.participants[existingIdx];
        if (existing.pinHash !== null) {
          if (!verifyPin(pin, existing.pinHash)) {
            throw new Error("PIN_MISMATCH");
          }
          enteredParticipant = existing;
          return room;
        }

        // Pre-added participant claiming their seat for the first time
        const claimed: ParticipantRecord = {
          ...existing,
          pinHash: hashPin(pin),
          wishlist: wishlist || existing.wishlist,
        };
        room.participants[existingIdx] = claimed;
        enteredParticipant = claimed;
        isNew = true;
        return room;
      }

      if (room.status !== "open") {
        throw new Error("ROOM_CLOSED_FOR_NEW");
      }

      const created: ParticipantRecord = {
        id: randomUUID(),
        name: cleanName,
        pinHash: hashPin(pin),
        isOrganizer: false,
        isParticipating: true,
        wishlist,
        hasRevealed: false,
        avatarColor: pickAvatarColor(cleanName),
        joinedAt: new Date().toISOString(),
      };
      room.participants.push(created);
      enteredParticipant = created;
      isNew = true;
      return room;
    });

    if (!enteredParticipant) {
      return errorResponse("No se pudo iniciar sesión.", 500);
    }

    const me = enteredParticipant as ParticipantRecord;
    await setSessionCookie(updatedRoom.code, me.id);

    return NextResponse.json({
      ok: true,
      isNew,
      room: buildPublicRoomView(updatedRoom, me),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
