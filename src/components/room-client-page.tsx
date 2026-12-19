"use client";

import { useState } from "react";
import {
  RoomLoginView,
  type PublicRoomInviteInfo,
} from "@/components/room-login-view";
import { RoomWorkspace } from "@/components/room-workspace";
import type { PublicRoomView } from "@/lib/types";

interface RoomClientPageProps {
  initialRoom: PublicRoomView | null;
  initialInviteInfo: PublicRoomInviteInfo;
}

export function RoomClientPage({
  initialRoom,
  initialInviteInfo,
}: RoomClientPageProps) {
  const [room, setRoom] = useState<PublicRoomView | null>(initialRoom);
  const [inviteInfo, setInviteInfo] =
    useState<PublicRoomInviteInfo>(initialInviteInfo);

  async function handleLoggedOut() {
    setRoom(null);
    try {
      const res = await fetch(`/api/rooms/${inviteInfo.code}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          authenticated?: boolean;
          roomInfo?: PublicRoomInviteInfo;
        };
        if (!data.authenticated && data.roomInfo) {
          setInviteInfo(data.roomInfo);
        }
      }
    } catch {
      // ignore
    }
  }

  if (!room) {
    return (
      <RoomLoginView
        roomInfo={inviteInfo}
        onAuthenticated={(authenticatedRoom) => setRoom(authenticatedRoom)}
      />
    );
  }

  return (
    <RoomWorkspace
      room={room}
      onRoomUpdated={(updated) => setRoom(updated)}
      onLoggedOut={handleLoggedOut}
    />
  );
}
