import { cookies } from "next/headers";
import { signSessionToken, verifySessionToken } from "./crypto";
import type { ParticipantRecord, PublicRoomView, RoomRecord } from "./types";
import { normalizeRoomCode } from "./utils";

export const SESSION_COOKIE_NAME = "amigo_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export async function getSessionForRoom(roomCode: string): Promise<{
  roomCode: string;
  participantId: string;
} | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  const payload = verifySessionToken(raw);
  if (!payload) return null;
  if (normalizeRoomCode(payload.roomCode) !== normalizeRoomCode(roomCode)) {
    return null;
  }
  return {
    roomCode: normalizeRoomCode(payload.roomCode),
    participantId: payload.participantId,
  };
}

export async function getAnySession(): Promise<{
  roomCode: string;
  participantId: string;
} | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  const payload = verifySessionToken(raw);
  if (!payload) return null;
  return {
    roomCode: normalizeRoomCode(payload.roomCode),
    participantId: payload.participantId,
  };
}

export async function setSessionCookie(roomCode: string, participantId: string) {
  const cookieStore = await cookies();
  const token = signSessionToken({
    roomCode: normalizeRoomCode(roomCode),
    participantId,
    exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  });

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export function buildPublicRoomView(
  room: RoomRecord,
  me: ParticipantRecord
): PublicRoomView {
  let assignment: PublicRoomView["assignment"] = null;
  if (room.status !== "open" && me.isParticipating) {
    const receiverId = room.assignments[me.id];
    const receiver = room.participants.find((p) => p.id === receiverId);
    if (receiver) {
      assignment = {
        receiverId: receiver.id,
        receiverName: receiver.name,
        receiverAvatarColor: receiver.avatarColor,
        receiverWishlist: receiver.wishlist,
        hasRevealed: me.hasRevealed,
      };
    }
  }

  return {
    code: room.code,
    name: room.name,
    budget: room.budget,
    eventDate: room.eventDate,
    description: room.description,
    status: room.status,
    createdAt: room.createdAt,
    drawnAt: room.drawnAt,
    me: {
      id: me.id,
      name: me.name,
      isOrganizer: me.isOrganizer,
      isParticipating: me.isParticipating,
      wishlist: me.wishlist,
      hasRevealed: me.hasRevealed,
      avatarColor: me.avatarColor,
    },
    participants: room.participants.map((p) => ({
      id: p.id,
      name: p.name,
      isOrganizer: p.isOrganizer,
      isParticipating: p.isParticipating,
      hasPin: p.pinHash !== null,
      hasRevealed: p.hasRevealed,
      avatarColor: p.avatarColor,
      joinedAt: p.joinedAt,
    })),
    assignment,
  };
}
