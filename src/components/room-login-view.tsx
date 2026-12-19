"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Gift,
  KeyRound,
  Lock,
  Snowflake,
  Users,
  Wallet,
} from "lucide-react";
import { ChristmasBackdrop } from "@/components/christmas-backdrop";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PublicRoomView, RoomStatus } from "@/lib/types";

export interface PublicRoomInviteInfo {
  code: string;
  name: string;
  budget: string | null;
  eventDate: string | null;
  description: string | null;
  status: RoomStatus;
  participantCount: number;
  pendingClaimNames: string[];
  registeredNames: string[];
}

interface RoomLoginViewProps {
  roomInfo: PublicRoomInviteInfo;
  onAuthenticated: (room: PublicRoomView) => void;
}

export function RoomLoginView({
  roomInfo,
  onAuthenticated,
}: RoomLoginViewProps) {
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);

  const isSelectedPending = roomInfo.pendingClaimNames.some(
    (n) => n.toLocaleLowerCase("es") === name.trim().toLocaleLowerCase("es")
  );
  const isSelectedRegistered = roomInfo.registeredNames.some(
    (n) => n.toLocaleLowerCase("es") === name.trim().toLocaleLowerCase("es")
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin.trim())) {
      toast.error("El PIN debe tener exactamente 4 dígitos.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/rooms/${roomInfo.code}/enter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          pin: pin.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        isNew?: boolean;
        room?: PublicRoomView;
      } | null;

      if (!res.ok || !data?.room) {
        toast.error(data?.error || "No pudimos completar el acceso.");
        return;
      }

      toast.success(
        data.isNew
          ? "¡Ya estás dentro de la sala!"
          : `Bienvenido de nuevo, ${data.room.me.name}`
      );
      onAuthenticated(data.room);
    } catch {
      toast.error("Error de conexión al entrar a la sala.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-dvh flex flex-col">
      <ChristmasBackdrop />
      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-10">
        <div className="mb-4 flex items-center justify-between">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/">
              <ArrowLeft className="size-4" />
              Volver al inicio
            </Link>
          </Button>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Snowflake className="text-primary size-3.5" />
            Navidad
          </span>
        </div>

      <Card className="shadow-sm">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-lg">
                <Gift className="size-4" />
              </span>
              <span className="font-mono text-xs font-semibold tracking-wider text-muted-foreground">
                SALA {roomInfo.code}
              </span>
            </div>
            <Badge
              variant={
                roomInfo.status === "open"
                  ? "success"
                  : roomInfo.status === "drawn"
                    ? "default"
                    : "secondary"
              }
            >
              {roomInfo.status === "open"
                ? "Inscripción abierta"
                : roomInfo.status === "drawn"
                  ? "Sorteo realizado"
                  : "Evento finalizado"}
            </Badge>
          </div>

          <div>
            <CardTitle className="text-2xl">{roomInfo.name}</CardTitle>
            {roomInfo.description ? (
              <CardDescription className="mt-1.5">
                {roomInfo.description}
              </CardDescription>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="outline">
              <Users className="size-3" />
              {roomInfo.participantCount} participantes
            </Badge>
            {roomInfo.budget ? (
              <Badge variant="outline">
                <Wallet className="size-3" />
                {roomInfo.budget}
              </Badge>
            ) : null}
            {roomInfo.eventDate ? (
              <Badge variant="outline">
                <CalendarDays className="size-3" />
                {roomInfo.eventDate}
              </Badge>
            ) : null}
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {roomInfo.pendingClaimNames.length > 0 ? (
            <div className="space-y-2 rounded-lg border bg-muted/45 p-3">
              <p className="text-xs font-medium text-foreground">
                Nombres pendientes por activar (toca el tuyo):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {roomInfo.pendingClaimNames.map((item) => (
                  <Button
                    key={item}
                    type="button"
                    size="xs"
                    variant={
                      name.trim().toLocaleLowerCase("es") ===
                      item.toLocaleLowerCase("es")
                        ? "default"
                        : "outline"
                    }
                    onClick={() => setName(item)}
                  >
                    {item}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          {roomInfo.registeredNames.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Ya registrados (si vuelves a entrar, toca tu nombre):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {roomInfo.registeredNames.map((item) => (
                  <Button
                    key={item}
                    type="button"
                    size="xs"
                    variant={
                      name.trim().toLocaleLowerCase("es") ===
                      item.toLocaleLowerCase("es")
                        ? "default"
                        : "secondary"
                    }
                    onClick={() => setName(item)}
                  >
                    {item}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="room-login-name">Tu nombre</Label>
              <Input
                id="room-login-name"
                placeholder={
                  roomInfo.status === "open"
                    ? "Escribe tu nombre o selecciónalo arriba"
                    : "Selecciona o escribe tu nombre registrado"
                }
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={50}
                autoComplete="name"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="room-login-pin">
                {isSelectedRegistered
                  ? "Ingresa tu PIN de 4 dígitos"
                  : isSelectedPending
                    ? "Crea tu PIN de 4 dígitos para activar tu lugar"
                    : "PIN personal (4 dígitos)"}
              </Label>
              <div className="relative">
                <KeyRound className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4" />
                <Input
                  id="room-login-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  placeholder="••••"
                  value={pin}
                  onChange={(e) =>
                    setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  className="pl-9 font-mono tracking-[0.35em]"
                  required
                />
              </div>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3 shrink-0" />
                Solo tú conoces tu PIN; así nadie más puede ver a quién regalas.
              </p>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={loading}
            >
              {loading
                ? "Verificando..."
                : isSelectedRegistered
                  ? "Entrar a la sala"
                  : "Unirme y entrar"}
              <ArrowRight className="size-4" />
            </Button>
          </form>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
