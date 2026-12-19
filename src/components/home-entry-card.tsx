"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Plus, Users } from "lucide-react";
import { toast } from "sonner";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { normalizeRoomCode } from "@/lib/utils";

interface HomeEntryCardProps {
  initialRoomCode?: string;
}

export function HomeEntryCard({ initialRoomCode = "" }: HomeEntryCardProps) {
  const router = useRouter();

  // Join existing room state
  const [joinCode, setJoinCode] = useState(normalizeRoomCode(initialRoomCode));
  const [joinName, setJoinName] = useState("");
  const [joinPin, setJoinPin] = useState("");
  const [joinLoading, setJoinLoading] = useState(false);

  // Create room state
  const [roomName, setRoomName] = useState("");
  const [organizerName, setOrganizerName] = useState("");
  const [organizerPin, setOrganizerPin] = useState("");
  const [budget, setBudget] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [description, setDescription] = useState("");
  const [isParticipating, setIsParticipating] = useState(true);
  const [createLoading, setCreateLoading] = useState(false);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    const code = normalizeRoomCode(joinCode);
    if (code.length < 4) {
      toast.error("Ingresa un código de sala válido.");
      return;
    }
    if (!/^\d{4}$/.test(joinPin.trim())) {
      toast.error("Tu PIN debe tener exactamente 4 dígitos numéricos.");
      return;
    }

    setJoinLoading(true);
    try {
      const res = await fetch(`/api/rooms/${code}/enter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: joinName.trim(),
          pin: joinPin.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        isNew?: boolean;
      } | null;

      if (!res.ok) {
        toast.error(data?.error || "No pudimos iniciar sesión en la sala.");
        return;
      }

      toast.success(
        data?.isNew
          ? "¡Bienvenido! Ya quedaste registrado en la sala."
          : "Sesión iniciada."
      );
      router.push(`/sala/${code}`);
      router.refresh();
    } catch {
      toast.error("Error de conexión. Intenta nuevamente.");
    } finally {
      setJoinLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4}$/.test(organizerPin.trim())) {
      toast.error("El PIN del organizador debe tener 4 dígitos numéricos.");
      return;
    }

    setCreateLoading(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomName: roomName.trim(),
          organizerName: organizerName.trim(),
          pin: organizerPin.trim(),
          budget: budget.trim(),
          eventDate: eventDate.trim(),
          description: description.trim(),
          isParticipating,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        code?: string;
      } | null;

      if (!res.ok || !data?.code) {
        toast.error(data?.error || "No se pudo crear la sala.");
        return;
      }

      toast.success(`Sala ${data.code} creada. Comparte el enlace con tu grupo.`);
      router.push(`/sala/${data.code}`);
      router.refresh();
    } catch {
      toast.error("Error de conexión. Intenta nuevamente.");
    } finally {
      setCreateLoading(false);
    }
  }

  return (
    <Card className="w-full shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-xl">Acceso rápido</CardTitle>
        <CardDescription>
          Sin cuentas de Google ni contraseñas largas: solo tu nombre y un PIN
          de 4 dígitos.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="join" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="join">
              <Users className="size-4" />
              Entrar a sala
            </TabsTrigger>
            <TabsTrigger value="create">
              <Plus className="size-4" />
              Crear sala
            </TabsTrigger>
          </TabsList>

          <TabsContent value="join" className="pt-3">
            <form onSubmit={handleJoin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="join-code">Código de sala</Label>
                <Input
                  id="join-code"
                  placeholder="Ej. K8M4P2"
                  value={joinCode}
                  onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                  maxLength={10}
                  className="font-mono tracking-widest uppercase"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="join-name">Tu nombre</Label>
                <Input
                  id="join-name"
                  placeholder="Ej. Camila Rojas"
                  value={joinName}
                  onChange={(e) => setJoinName(e.target.value)}
                  maxLength={50}
                  autoComplete="name"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="join-pin">PIN personal (4 dígitos)</Label>
                <div className="relative">
                  <KeyRound className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4" />
                  <Input
                    id="join-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="\d{4}"
                    maxLength={4}
                    placeholder="••••"
                    value={joinPin}
                    onChange={(e) =>
                      setJoinPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                    className="pl-9 font-mono tracking-[0.35em]"
                    required
                  />
                </div>
                <p className="text-muted-foreground text-xs">
                  Si es tu primera vez, este PIN quedará guardado para proteger tu
                  secreto. Si ya entraste antes, usa el mismo PIN.
                </p>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={joinLoading}
              >
                {joinLoading ? "Entrando..." : "Entrar a la sala"}
                <ArrowRight className="size-4" />
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="create" className="pt-3">
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="create-room-name">Nombre del intercambio</Label>
                <Input
                  id="create-room-name"
                  placeholder="Ej. Amigo Secreto Navidad 2026"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  maxLength={80}
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="create-organizer">Tu nombre</Label>
                  <Input
                    id="create-organizer"
                    placeholder="Ej. Luis Mendoza"
                    value={organizerName}
                    onChange={(e) => setOrganizerName(e.target.value)}
                    maxLength={50}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="create-pin">Tu PIN (4 dígitos)</Label>
                  <Input
                    id="create-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="\d{4}"
                    maxLength={4}
                    placeholder="••••"
                    value={organizerPin}
                    onChange={(e) =>
                      setOrganizerPin(
                        e.target.value.replace(/\D/g, "").slice(0, 4)
                      )
                    }
                    className="font-mono tracking-[0.35em]"
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="create-budget">Presupuesto (opcional)</Label>
                  <Input
                    id="create-budget"
                    placeholder="Ej. $20 USD"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    maxLength={40}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="create-date">Fecha del evento (opcional)</Label>
                  <Input
                    id="create-date"
                    placeholder="Ej. 20 de diciembre"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    maxLength={40}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="create-notes">Notas o reglas (opcional)</Label>
                <Textarea
                  id="create-notes"
                  placeholder="Ej. Entregar los regalos en la cena de cierre a las 7:00 PM."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={240}
                  className="min-h-16"
                />
              </div>

              <div className="bg-muted/60 flex items-center justify-between rounded-lg border px-3 py-2.5">
                <div className="space-y-0.5 pr-3">
                  <Label htmlFor="create-participate" className="text-sm">
                    También participo en el sorteo
                  </Label>
                  <p className="text-muted-foreground text-xs">
                    Desactívalo si solo vas a coordinar la sala.
                  </p>
                </div>
                <Switch
                  id="create-participate"
                  checked={isParticipating}
                  onCheckedChange={setIsParticipating}
                />
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={createLoading}
              >
                {createLoading ? "Creando sala..." : "Crear sala y obtener enlace"}
                <ArrowRight className="size-4" />
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
