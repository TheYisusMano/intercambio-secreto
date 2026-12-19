import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { ArrowLeft, Gift } from "lucide-react";
import { RoomClientPage } from "@/components/room-client-page";
import type { PublicRoomInviteInfo } from "@/components/room-login-view";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { buildPublicRoomView, getSessionForRoom } from "@/lib/auth";
import { getRoom, StorageConfigError } from "@/lib/store";
import { normalizeRoomCode } from "@/lib/utils";

function RoomLoadingFallback() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-6 px-4 py-8 md:px-6">
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <Skeleton className="h-96 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    </div>
  );
}

async function RoomContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await io();
  const { code } = await params;
  const normCode = normalizeRoomCode(code);

  let room = null;
  let configError: string | null = null;

  try {
    room = await getRoom(normCode);
  } catch (err) {
    if (err instanceof StorageConfigError) {
      configError = err.message;
    } else {
      throw err;
    }
  }

  if (configError) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-lg items-center justify-center px-4">
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Falta configurar almacenamiento</CardTitle>
            <CardDescription>{configError}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href="/">
                <ArrowLeft className="size-4" />
                Volver al inicio
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-lg items-center justify-center px-4">
        <Card className="w-full">
          <CardHeader>
            <div className="bg-muted mb-2 flex size-10 items-center justify-center rounded-lg">
              <Gift className="size-5 text-muted-foreground" />
            </div>
            <CardTitle>No encontramos la sala {normCode || code}</CardTitle>
            <CardDescription>
              Verifica el código con el organizador o crea una sala nueva desde
              el inicio.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/">
                <ArrowLeft className="size-4" />
                Ir al inicio
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const session = await getSessionForRoom(room.code);
  const me = session
    ? room.participants.find((p) => p.id === session.participantId) ?? null
    : null;

  const initialRoom = me ? buildPublicRoomView(room, me) : null;
  const initialInviteInfo: PublicRoomInviteInfo = {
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
  };

  return (
    <RoomClientPage
      initialRoom={initialRoom}
      initialInviteInfo={initialInviteInfo}
    />
  );
}

export default function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<RoomLoadingFallback />}>
      <RoomContent params={params} />
    </Suspense>
  );
}
