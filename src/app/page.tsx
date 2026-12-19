import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import {
  ArrowRight,
  CandyCane,
  Gift,
  MessageSquare,
  Snowflake,
  TreePine,
} from "lucide-react";
import { ChristmasBackdrop } from "@/components/christmas-backdrop";
import { HolidayGarland } from "@/components/holiday-garland";
import { HomeEntryCard } from "@/components/home-entry-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getAnySession } from "@/lib/auth";
import { getRoom } from "@/lib/store";

async function ActiveSessionBanner() {
  await io();

  let activeSessionRoom: {
    code: string;
    roomName: string;
    participantName: string;
  } | null = null;

  try {
    const session = await getAnySession();
    if (session) {
      const room = await getRoom(session.roomCode);
      const me = room?.participants.find((p) => p.id === session.participantId);
      if (room && me) {
        activeSessionRoom = {
          code: room.code,
          roomName: room.name,
          participantName: me.name,
        };
      }
    }
  } catch {
    // Storage might not be configured yet on cold deploy
  }

  if (!activeSessionRoom) return null;

  return (
    <Card className="border-primary/25 bg-accent/35 shadow-xs">
      <CardContent className="flex flex-col items-start justify-between gap-4 pt-0 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-sm font-semibold">
            Ya tienes una sesión activa como{" "}
            <span className="text-primary">
              {activeSessionRoom.participantName}
            </span>
          </p>
          <p className="text-sm text-muted-foreground">
            Sala:{" "}
            <strong className="text-foreground">
              {activeSessionRoom.roomName}
            </strong>{" "}
            (<span className="font-mono">{activeSessionRoom.code}</span>)
          </p>
        </div>
        <Button asChild size="default">
          <Link href={`/sala/${activeSessionRoom.code}`}>
            Ir a mi sala
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

export default function HomePage() {
  return (
    <div className="relative min-h-dvh flex flex-col">
      <ChristmasBackdrop />

      <header className="relative z-10 border-b bg-card/90 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3.5 md:px-6">
          <div className="flex items-center gap-2.5">
            <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg shadow-xs">
              <TreePine className="size-4" />
            </span>
            <span className="text-base font-semibold tracking-tight">
              Intercambio Secreto
            </span>
          </div>
          <Badge variant="outline" className="gap-1.5 font-mono text-xs">
            <Snowflake className="text-primary size-3" />
            Navidad · Chat anónimo
          </Badge>
        </div>
        <HolidayGarland />
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-8 px-4 py-8 md:px-6 md:py-12">
        <Suspense fallback={null}>
          <ActiveSessionBanner />
        </Suspense>

        <div className="grid items-start gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
          <section className="space-y-6 pt-2">
            <div className="space-y-4">
              <h1 className="max-w-xl text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                Organiza tu amigo secreto navideño y chatea en anónimo.
              </h1>
              <p className="max-w-prose text-base leading-relaxed text-muted-foreground">
                Crea una sala en segundos, comparte el enlace por WhatsApp y
                deja que cada persona entre solo con su nombre y un PIN de 4
                dígitos. Sin registros largos ni configuraciones pesadas.
              </p>
            </div>

            <div className="grid gap-3 pt-2">
              <div className="flex items-start gap-3.5 rounded-xl border bg-card/95 p-4 shadow-2xs">
                <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
                  <CandyCane className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">
                    Login básico en 10 segundos
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Cada participante entra con el código de sala, su nombre y
                    un PIN de 4 dígitos para proteger su regalo secreto.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-xl border bg-card/95 p-4 shadow-2xs">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600/12 text-emerald-700">
                  <Gift className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">
                    Sorteo secreto navideño
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Nadie se saca a sí mismo y cada participante destapa su
                    pareja solo cuando esté listo, con opción de ocultar pantalla.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-xl border bg-card/95 p-4 shadow-2xs">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700">
                  <MessageSquare className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">
                    Doble chat anónimo en vivo
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Conversa como «Tu Amigo Secreto» con quien vas a regalar y
                    responde por separado a quien te regala a ti.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section>
            <HomeEntryCard />
          </section>
        </div>
      </main>
    </div>
  );
}
