"use client";

import { useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import {
  CalendarDays,
  Check,
  Copy,
  Eye,
  EyeOff,
  Flag,
  Gift,
  LogOut,
  Ribbon,
  RotateCcw,
  Save,
  Share2,
  Shuffle,
  Snowflake,
  Sparkles,
  Trash2,
  TreePine,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { AnonymousChat } from "@/components/anonymous-chat";
import { ChristmasBackdrop } from "@/components/christmas-backdrop";
import { HolidayGarland } from "@/components/holiday-garland";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type { PublicRoomView } from "@/lib/types";
import { getInitials } from "@/lib/utils";

interface RoomWorkspaceProps {
  room: PublicRoomView;
  onRoomUpdated: (room: PublicRoomView) => void;
  onLoggedOut: () => void;
}

export function RoomWorkspace({
  room,
  onRoomUpdated,
  onLoggedOut,
}: RoomWorkspaceProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [hideMatch, setHideMatch] = useState(false);
  const [revealing, setRevealing] = useState(false);

  const [wishlist, setWishlist] = useState(room.me.wishlist);
  const [savingWishlist, setSavingWishlist] = useState(false);

  const [newParticipantName, setNewParticipantName] = useState("");
  const [addingParticipant, setAddingParticipant] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [completing, setCompleting] = useState(false);

  const activeParticipants = room.participants.filter((p) => p.isParticipating);
  const canDraw = room.status === "open" && activeParticipants.length >= 3;

  async function refreshRoom() {
    const res = await fetch(`/api/rooms/${room.code}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      authenticated?: boolean;
      room?: PublicRoomView;
    };
    if (data.authenticated && data.room) {
      onRoomUpdated(data.room);
    }
  }

  async function copyInviteLink() {
    const url = `${window.location.origin}/sala/${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success("Enlace de invitación copiado.");
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error("No se pudo copiar el enlace.");
    }
  }

  async function copyRoomCode() {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      toast.success(`Código ${room.code} copiado.`);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      toast.error("No se pudo copiar el código.");
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Cerraste sesión en esta sala.");
    onLoggedOut();
  }

  async function handleSaveWishlist(e: React.FormEvent) {
    e.preventDefault();
    setSavingWishlist(true);
    try {
      const res = await fetch(`/api/rooms/${room.code}/me`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wishlist }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        room?: PublicRoomView;
      } | null;
      if (!res.ok || !data?.room) {
        toast.error(data?.error || "No se pudieron guardar tus gustos.");
        return;
      }
      onRoomUpdated(data.room);
      toast.success("Lista de gustos guardada.");
    } catch {
      toast.error("Error de conexión al guardar.");
    } finally {
      setSavingWishlist(false);
    }
  }

  async function handleRevealMatch() {
    setRevealing(true);
    try {
      const res = await fetch(`/api/rooms/${room.code}/me`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hasRevealed: true }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        room?: PublicRoomView;
      } | null;
      if (!res.ok || !data?.room) {
        toast.error(data?.error || "No se pudo revelar la asignación.");
        return;
      }
      onRoomUpdated(data.room);
      setHideMatch(false);
      confetti({
        particleCount: 85,
        spread: 72,
        origin: { y: 0.65 },
        colors: ["#BE123C", "#15803D", "#D97706", "#FFFFFF"],
      });
    } catch {
      toast.error("Error de conexión al revelar.");
    } finally {
      setRevealing(false);
    }
  }

  async function handleAddParticipant(e: React.FormEvent) {
    e.preventDefault();
    const clean = newParticipantName.trim();
    if (!clean) return;
    setAddingParticipant(true);
    try {
      const res = await fetch(`/api/rooms/${room.code}/participants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        room?: PublicRoomView;
      } | null;
      if (!res.ok || !data?.room) {
        toast.error(data?.error || "No se pudo agregar al participante.");
        return;
      }
      onRoomUpdated(data.room);
      setNewParticipantName("");
      toast.success(`${clean} agregado. Al entrar creará su PIN.`);
    } catch {
      toast.error("Error de conexión.");
    } finally {
      setAddingParticipant(false);
    }
  }

  async function handleRemoveParticipant(participantId: string, name: string) {
    try {
      const res = await fetch(
        `/api/rooms/${room.code}/participants/${participantId}`,
        { method: "DELETE" }
      );
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        room?: PublicRoomView;
      } | null;
      if (!res.ok || !data?.room) {
        toast.error(data?.error || "No se pudo quitar al participante.");
        return;
      }
      onRoomUpdated(data.room);
      toast.success(`${name} fue quitado de la sala.`);
    } catch {
      toast.error("Error de conexión.");
    }
  }

  async function handleResetPin(participantId: string, name: string) {
    try {
      const res = await fetch(
        `/api/rooms/${room.code}/participants/${participantId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reset_pin" }),
        }
      );
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        room?: PublicRoomView;
      } | null;
      if (!res.ok || !data?.room) {
        toast.error(data?.error || "No se pudo restablecer el PIN.");
        return;
      }
      onRoomUpdated(data.room);
      toast.success(`PIN de ${name} restablecido. Ya puede elegir uno nuevo.`);
    } catch {
      toast.error("Error de conexión.");
    }
  }

  async function handleRunDraw() {
    setDrawing(true);
    try {
      const res = await fetch(`/api/rooms/${room.code}/draw`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        room?: PublicRoomView;
      } | null;
      if (!res.ok || !data?.room) {
        toast.error(data?.error || "No se pudo realizar el sorteo.");
        return;
      }
      onRoomUpdated(data.room);
      toast.success("¡Sorteo realizado! Todos ya pueden descubrir a quién regalan.");
    } catch {
      toast.error("Error de conexión al sortear.");
    } finally {
      setDrawing(false);
    }
  }

  async function handleCompleteRoom() {
    setCompleting(true);
    try {
      const res = await fetch(`/api/rooms/${room.code}/complete`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        room?: PublicRoomView;
      } | null;
      if (!res.ok || !data?.room) {
        toast.error(data?.error || "No se pudo finalizar el evento.");
        return;
      }
      onRoomUpdated(data.room);
      toast.success("Evento finalizado. El chat quedó en modo lectura.");
    } catch {
      toast.error("Error de conexión.");
    } finally {
      setCompleting(false);
    }
  }

  const participantsCard = (
    <Card className="shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="size-4" />
              Participantes ({room.participants.length})
            </CardTitle>
            <CardDescription className="mt-1">
              {room.status === "open"
                ? `${activeParticipants.length} participando en el sorteo (mínimo 3).`
                : "Estado de los integrantes de la sala."}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => refreshRoom()}
          >
            Actualizar
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {room.me.isOrganizer && room.status === "open" ? (
          <form onSubmit={handleAddParticipant} className="flex gap-2">
            <Input
              placeholder="Pre-agregar participante (nombre)"
              value={newParticipantName}
              onChange={(e) => setNewParticipantName(e.target.value)}
              maxLength={50}
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={addingParticipant || !newParticipantName.trim()}
            >
              <UserPlus className="size-4" />
              Agregar
            </Button>
          </form>
        ) : null}

        <ul className="divide-y rounded-xl border bg-card">
          {room.participants.map((p) => (
            <li
              key={p.id}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Avatar className="size-8">
                  <AvatarFallback className={p.avatarColor}>
                    {getInitials(p.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-medium">
                      {p.name}
                      {p.id === room.me.id ? " (Tú)" : ""}
                    </span>
                    {p.isOrganizer ? (
                      <Badge variant="outline" className="text-[10px]">
                        Organizador
                      </Badge>
                    ) : null}
                    {!p.isParticipating ? (
                      <Badge variant="secondary" className="text-[10px]">
                        Observador
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {!p.hasPin
                      ? "Pendiente de crear su PIN"
                      : room.status === "open"
                        ? "Listo para el sorteo"
                        : !p.isParticipating
                          ? "Coordina la sala"
                          : p.hasRevealed
                            ? "Ya descubrió su amigo"
                            : "Aún no revela su amigo"}
                  </p>
                </div>
              </div>

              {room.me.isOrganizer && p.id !== room.me.id ? (
                <div className="flex shrink-0 items-center gap-1">
                  {p.hasPin ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title={`Restablecer PIN de ${p.name}`}
                      onClick={() => handleResetPin(p.id, p.name)}
                    >
                      <RotateCcw className="size-3.5" />
                    </Button>
                  ) : null}
                  {room.status === "open" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title={`Quitar a ${p.name}`}
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleRemoveParticipant(p.id, p.name)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );

  const wishlistCard = (
    <Card className="shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          Tus gustos o ideas de regalo
        </CardTitle>
        <CardDescription>
          Quien te regale podrá ver esta nota de forma privada.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSaveWishlist} className="space-y-3">
          <Textarea
            placeholder="Ej. Café de especialidad, chocolates oscuros, talla M en camisetas, libros de ficción..."
            value={wishlist}
            onChange={(e) => setWishlist(e.target.value)}
            maxLength={280}
            className="min-h-20"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-muted-foreground">
              {wishlist.length}/280
            </span>
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              disabled={savingWishlist || wishlist === room.me.wishlist}
            >
              <Save className="size-3.5" />
              {savingWishlist ? "Guardando..." : "Guardar gustos"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );

  return (
    <div className="relative min-h-dvh flex flex-col">
      <ChristmasBackdrop />

      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-foreground transition-opacity hover:opacity-80"
            >
              <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg shadow-xs">
                <TreePine className="size-4" />
              </span>
              <span className="text-sm font-semibold tracking-tight">
                Intercambio Secreto
              </span>
            </Link>
            <Separator orientation="vertical" className="hidden h-5 sm:block" />
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={copyRoomCode}
              className="font-mono tracking-wider"
            >
              {copiedCode ? (
                <Check className="size-3 text-emerald-600" />
              ) : (
                <Copy className="size-3" />
              )}
              {room.code}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={copyInviteLink}
            >
              {copiedLink ? (
                <Check className="size-3.5 text-emerald-600" />
              ) : (
                <Share2 className="size-3.5" />
              )}
              {copiedLink ? "Enlace copiado" : "Compartir enlace"}
            </Button>

            <Badge variant="outline" className="hidden h-8 px-3 sm:inline-flex">
              {room.me.name}
            </Badge>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleLogout}
            >
              <LogOut className="size-3.5" />
              Salir
            </Button>
          </div>
        </div>
        <HolidayGarland />
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
        {/* Room Summary Header */}
        <section className="flex flex-col justify-between gap-4 border-b pb-5 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  room.status === "open"
                    ? "success"
                    : room.status === "drawn"
                      ? "default"
                      : "secondary"
                }
              >
                {room.status === "open"
                  ? "Inscripción abierta"
                  : room.status === "drawn"
                    ? "Sorteo realizado"
                    : "Evento finalizado"}
              </Badge>
              {room.budget ? (
                <Badge variant="outline">
                  <Wallet className="size-3" />
                  {room.budget}
                </Badge>
              ) : null}
              {room.eventDate ? (
                <Badge variant="outline">
                  <CalendarDays className="size-3" />
                  {room.eventDate}
                </Badge>
              ) : null}
            </div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
              {room.name}
            </h1>
            {room.description ? (
              <p className="max-w-2xl text-sm text-muted-foreground">
                {room.description}
              </p>
            ) : null}
          </div>

          {room.me.isOrganizer && room.status === "drawn" ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" disabled={completing}>
                  <Flag className="size-3.5" />
                  Finalizar intercambio
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Finalizar el intercambio?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Los chats quedarán en modo de solo lectura y el evento se
                    marcará como cerrado.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={handleCompleteRoom}>
                    Sí, finalizar evento
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : null}
        </section>

        {room.status === "open" ? (
          <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
            <div className="space-y-6">
              <Card className="shadow-xs">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Shuffle className="text-primary size-4" />
                    Esperando el sorteo
                  </CardTitle>
                  <CardDescription>
                    Comparte el código{" "}
                    <span className="font-mono font-semibold text-foreground">
                      {room.code}
                    </span>{" "}
                    o el enlace de invitación para que entren todos los
                    participantes con su nombre y PIN de 4 dígitos.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl border bg-muted/45 px-4 py-3">
                    <div>
                      <p className="text-sm font-medium">
                        Participantes activos
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Se requieren mínimo 3 personas para hacer el sorteo.
                      </p>
                    </div>
                    <span className="font-mono text-2xl font-bold">
                      {activeParticipants.length}
                    </span>
                  </div>

                  {room.me.isOrganizer ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          size="lg"
                          className="w-full"
                          disabled={!canDraw || drawing}
                        >
                          <Sparkles className="size-4" />
                          {drawing
                            ? "Sorteando..."
                            : canDraw
                              ? "Realizar sorteo oficial"
                              : `Faltan ${3 - activeParticipants.length} participante(s) para sortear`}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            ¿Realizar el sorteo ahora?
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            Se asignarán las parejas secretas entre{" "}
                            <strong>{activeParticipants.length}</strong>{" "}
                            participantes y se habilitará el chat anónimo. No se
                            podrán agregar participantes nuevos después de
                            sortear.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Todavía no</AlertDialogCancel>
                          <AlertDialogAction onClick={handleRunDraw}>
                            Confirmar sorteo
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Cuando el organizador inicie el sorteo, verás aquí a quién
                      te tocó regalar y podrás chatear en anónimo.
                    </p>
                  )}
                </CardContent>
              </Card>

              {wishlistCard}
            </div>

            <div>{participantsCard}</div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Assignment Reveal Card */}
            {room.assignment ? (
              <Card className="border-primary/25 bg-accent/40 shadow-xs">
                <CardContent className="pt-0">
                  {!room.assignment.hasRevealed ? (
                    <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="flex items-start gap-3.5">
                        <span className="bg-primary text-primary-foreground flex size-11 shrink-0 items-center justify-center rounded-xl shadow-xs">
                          <Ribbon className="size-5" />
                        </span>
                        <div className="space-y-1">
                          <p className="flex items-center gap-2 text-lg font-semibold">
                            Tu regalo secreto está listo
                            <Snowflake className="text-primary size-4" />
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Asegúrate de que nadie esté mirando tu pantalla
                            antes de abrir a quién te tocó regalar esta Navidad.
                          </p>
                        </div>
                      </div>
                      <Button
                        size="lg"
                        onClick={handleRevealMatch}
                        disabled={revealing}
                      >
                        <Gift className="size-4" />
                        {revealing
                          ? "Abriendo..."
                          : "Revelar a quién le regalo"}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-4">
                        <Avatar className="size-12">
                          <AvatarFallback
                            className={
                              hideMatch
                                ? "bg-muted text-muted-foreground"
                                : room.assignment.receiverAvatarColor
                            }
                          >
                            {hideMatch
                              ? "••"
                              : getInitials(room.assignment.receiverName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-muted-foreground">
                            Te tocó regalarle a
                          </p>
                          <p className="text-2xl font-bold tracking-tight">
                            {hideMatch
                              ? "••••••••••"
                              : room.assignment.receiverName}
                          </p>
                          {!hideMatch && room.assignment.receiverWishlist ? (
                            <p className="text-sm text-muted-foreground">
                              <span className="font-medium text-foreground">
                                Sus gustos:{" "}
                              </span>
                              {room.assignment.receiverWishlist}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setHideMatch((v) => !v)}
                      >
                        {hideMatch ? (
                          <>
                            <Eye className="size-3.5" />
                            Mostrar nombre
                          </>
                        ) : (
                          <>
                            <EyeOff className="size-3.5" />
                            Ocultar pantalla
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Modo organizador observador
                  </CardTitle>
                  <CardDescription>
                    El sorteo está en marcha. Como elegiste no participar en el
                    intercambio, no tienes pareja asignada ni acceso a las
                    identidades secretas.
                  </CardDescription>
                </CardHeader>
              </Card>
            )}

            {/* Chat + Sidebar */}
            <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
              <div>
                <AnonymousChat roomCode={room.code} />
              </div>
              <div className="space-y-6">
                {room.me.isParticipating ? wishlistCard : null}
                {participantsCard}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
