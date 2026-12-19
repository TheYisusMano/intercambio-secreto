"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Gift,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
  Snowflake,
  TreePine,
} from "lucide-react";
import { toast } from "sonner";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { ChatThreadView } from "@/lib/types";
import { cn, getInitials } from "@/lib/utils";

interface AnonymousChatProps {
  roomCode: string;
}

function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es", {
      hour: "2-digit",
      minute: "2-digit",
      day: "numeric",
      month: "short",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function AnonymousChat({ roomCode }: AnonymousChatProps) {
  const [threads, setThreads] = useState<ChatThreadView[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"giving" | "receiving">("giving");
  const [drafts, setDrafts] = useState<{ giving: string; receiving: string }>({
    giving: "",
    receiving: "",
  });
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevCountsRef = useRef<Record<string, number>>({});

  const fetchThreads = useCallback(async () => {
    try {
      const res = await fetch(`/api/rooms/${roomCode}/chat`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { threads: ChatThreadView[] };
      setThreads(data.threads);
    } catch {
      // Keep quiet on background polling errors
    } finally {
      setLoading(false);
    }
  }, [roomCode]);

  useEffect(() => {
    fetchThreads();

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchThreads();
      }
    }, 3000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchThreads();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchThreads]);

  const currentThread = threads.find((t) => t.kind === activeTab) ?? threads[0];

  useEffect(() => {
    if (!currentThread) return;
    const prev = prevCountsRef.current[currentThread.kind] ?? 0;
    if (currentThread.messages.length > prev) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
    prevCountsRef.current[currentThread.kind] = currentThread.messages.length;
  }, [currentThread]);

  async function handleSend(kind: "giving" | "receiving") {
    const text = drafts[kind].trim();
    if (!text || sending) return;

    setSending(true);
    try {
      const res = await fetch(`/api/rooms/${roomCode}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, content: text }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        message?: ChatThreadView["messages"][number];
      } | null;

      if (!res.ok || !data?.message) {
        toast.error(data?.error || "No se pudo enviar el mensaje.");
        return;
      }

      setDrafts((prev) => ({ ...prev, [kind]: "" }));
      setThreads((prev) =>
        prev.map((thread) =>
          thread.kind === kind
            ? { ...thread, messages: [...thread.messages, data.message!] }
            : thread
        )
      );
      window.setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      }, 40);
    } catch {
      toast.error("No hay conexión para enviar el mensaje.");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (threads.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <MessageSquare className="size-4" />
            Chat anónimo
          </CardTitle>
          <CardDescription>
            El chat se activa automáticamente cuando participas en un sorteo ya
            realizado.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const givingThread = threads.find((t) => t.kind === "giving");
  const receivingThread = threads.find((t) => t.kind === "receiving");

  return (
    <Card className="flex flex-col shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MessageSquare className="text-primary size-4" />
              Chat anónimo
            </CardTitle>
            <CardDescription className="mt-1">
              Coordina detalles o deja pistas sin revelar tu identidad.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => fetchThreads()}
            title="Actualizar mensajes"
          >
            <RefreshCw className="size-3.5" />
            Actualizar
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "giving" | "receiving")}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="giving" className="gap-2">
              <Gift className="size-3.5" />
              <span className="truncate">
                Para {givingThread?.counterpartLabel ?? "tu elegido"}
              </span>
              {givingThread && givingThread.messages.length > 0 ? (
                <Badge variant="secondary" className="px-1.5 py-0 font-mono text-[10px]">
                  {givingThread.messages.length}
                </Badge>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="receiving" className="gap-2">
              <Snowflake className="size-3.5" />
              <span className="truncate">De tu Amigo Secreto</span>
              {receivingThread && receivingThread.messages.length > 0 ? (
                <Badge variant="secondary" className="px-1.5 py-0 font-mono text-[10px]">
                  {receivingThread.messages.length}
                </Badge>
              ) : null}
            </TabsTrigger>
          </TabsList>

          {threads.map((thread) => (
            <TabsContent key={thread.kind} value={thread.kind} className="mt-3">
              <div className="flex flex-col overflow-hidden rounded-xl border bg-muted/25">
                {/* Thread Identity Header */}
                <div className="flex items-center justify-between gap-3 border-b bg-card px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar className="size-9">
                      <AvatarFallback
                        className={
                          thread.kind === "giving"
                            ? thread.counterpartAvatarColor ?? "bg-primary text-primary-foreground"
                            : "bg-emerald-800 text-white"
                        }
                      >
                        {thread.kind === "giving" ? (
                          getInitials(thread.counterpartLabel)
                        ) : (
                          <TreePine className="size-4" />
                        )}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {thread.kind === "giving"
                          ? `Hablas con ${thread.counterpartLabel}`
                          : "Tu Amigo Secreto"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {thread.kind === "giving"
                          ? "Te ve como «Tu Amigo Secreto» (identidad oculta)"
                          : "Su identidad permanece secreta hasta el evento"}
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0">
                    <Lock className="size-3" />
                    Anónimo
                  </Badge>
                </div>

                {thread.kind === "giving" && thread.counterpartWishlist ? (
                  <div className="border-b bg-accent/55 px-4 py-2 text-xs text-accent-foreground">
                    <span className="font-semibold">Sus gustos: </span>
                    {thread.counterpartWishlist}
                  </div>
                ) : null}

                {/* Messages */}
                <div className="flex h-80 flex-col gap-2.5 overflow-y-auto px-4 py-4">
                  {thread.messages.length === 0 ? (
                    <div className="my-auto flex flex-col items-center justify-center gap-2 text-center">
                      <span className="bg-muted flex size-10 items-center justify-center rounded-full text-muted-foreground">
                        <MessageSquare className="size-4" />
                      </span>
                      <p className="text-sm font-medium">
                        {thread.kind === "giving"
                          ? `Envía el primer mensaje a ${thread.counterpartLabel}`
                          : "Aún no recibes mensajes"}
                      </p>
                      <p className="max-w-xs text-xs text-muted-foreground">
                        {thread.kind === "giving"
                          ? "Puedes preguntarle sobre tallas, colores favoritos o dejarle una pista divertida."
                          : "También puedes escribirle para agradecerle o darle ideas sobre lo que te gusta."}
                      </p>
                    </div>
                  ) : (
                    thread.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={cn(
                          "flex flex-col gap-1",
                          msg.isMine ? "items-end" : "items-start"
                        )}
                      >
                        <span className="px-1 text-[11px] font-medium text-muted-foreground">
                          {msg.isMine
                            ? thread.kind === "giving"
                              ? "Tú (como Amigo Secreto)"
                              : "Tú"
                            : thread.kind === "giving"
                              ? thread.counterpartLabel
                              : "Tu Amigo Secreto"}
                        </span>
                        <div
                          className={cn(
                            "max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words",
                            msg.isMine
                              ? "bg-primary text-primary-foreground rounded-br-sm"
                              : "bg-card text-foreground border rounded-bl-sm shadow-2xs"
                          )}
                        >
                          {msg.content}
                        </div>
                        <span className="px-1 font-mono text-[10px] text-muted-foreground">
                          {formatMessageTime(msg.createdAt)}
                        </span>
                      </div>
                    ))
                  )}
                  <div ref={bottomRef} />
                </div>

                {/* Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend(thread.kind);
                  }}
                  className="flex items-end gap-2 border-t bg-card p-3"
                >
                  <Textarea
                    placeholder={
                      thread.canSend
                        ? thread.kind === "giving"
                          ? `Escribe de forma anónima a ${thread.counterpartLabel}...`
                          : "Responde a tu Amigo Secreto..."
                        : "El evento finalizó; el chat es de solo lectura."
                    }
                    value={drafts[thread.kind]}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [thread.kind]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend(thread.kind);
                      }
                    }}
                    disabled={!thread.canSend || sending}
                    maxLength={800}
                    className="min-h-10 max-h-28 resize-none"
                  />
                  <Button
                    type="submit"
                    size="icon-lg"
                    disabled={
                      !thread.canSend ||
                      sending ||
                      drafts[thread.kind].trim().length === 0
                    }
                    aria-label="Enviar mensaje"
                  >
                    <Send className="size-4" />
                  </Button>
                </form>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
