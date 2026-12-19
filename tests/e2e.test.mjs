import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const DEFAULT_BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

class CookieClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookie = "";
  }

  async request(urlPath, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (this.cookie) headers.Cookie = this.cookie;
    if (options.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(`${this.baseUrl}${urlPath}`, {
      ...options,
      headers,
      redirect: "manual",
    });

    const setCookies =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : [];
    for (const raw of setCookies) {
      const pair = raw.split(";")[0];
      if (pair.startsWith("amigo_session=")) {
        const value = pair.slice("amigo_session=".length);
        this.cookie = value ? pair : "";
      }
    }

    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, json, text };
  }
}

async function isHealthy(url) {
  try {
    const res = await fetch(`${url}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}

describe("End-to-End Secret Santa & Anonymous Chat Flow", () => {
  let baseUrl = DEFAULT_BASE_URL;
  let spawnedServer = null;
  const createdRoomCodes = [];

  before(async () => {
    const alreadyRunning = await isHealthy(baseUrl);
    if (!alreadyRunning) {
      const testPort = "3199";
      baseUrl = `http://127.0.0.1:${testPort}`;
      spawnedServer = spawn(
        process.execPath,
        [path.join("node_modules", "next", "dist", "bin", "next"), "start", "-p", testPort],
        { cwd: process.cwd(), stdio: "ignore" }
      );
      for (let i = 0; i < 40; i += 1) {
        if (await isHealthy(baseUrl)) break;
        await new Promise((r) => setTimeout(r, 250));
      }
      assert.equal(await isHealthy(baseUrl), true, "Test Next server should become healthy");
    }
  });

  after(() => {
    if (spawnedServer) {
      spawnedServer.kill();
    }
    // Clean up test rooms and chats from local .data/secret-santa.json
    const dbFile = path.join(process.cwd(), ".data", "secret-santa.json");
    if (createdRoomCodes.length > 0 && fs.existsSync(dbFile)) {
      try {
        const db = JSON.parse(fs.readFileSync(dbFile, "utf8"));
        for (const code of createdRoomCodes) {
          delete db.rooms?.[code];
          for (const chatKey of Object.keys(db.chats || {})) {
            if (chatKey.startsWith(`${code}:`)) {
              delete db.chats[chatKey];
            }
          }
        }
        fs.writeFileSync(dbFile, JSON.stringify(db, null, 2), "utf8");
      } catch {
        // ignore cleanup error
      }
    }
  });

  it("completes full lifecycle: create room, PIN auth, draw, reveal, anonymous chat, reset PIN, and complete", async () => {
    const ana = new CookieClient(baseUrl);
    const beto = new CookieClient(baseUrl);
    const carla = new CookieClient(baseUrl);
    const outsider = new CookieClient(baseUrl);

    // 1. Home page renders cleanly without Fospuca branding
    const home = await outsider.request("/");
    assert.equal(home.status, 200);
    assert.match(home.text, /Intercambio Secreto/);
    assert.equal(/fospuca/i.test(home.text), false);

    // 2. Organizer Ana creates a room with 4-digit PIN
    const createRes = await ana.request("/api/rooms", {
      method: "POST",
      body: JSON.stringify({
        roomName: "Navidad Prueba E2E",
        organizerName: "Ana",
        pin: "1111",
        budget: "$25",
        eventDate: "24 de diciembre",
        isParticipating: true,
      }),
    });
    assert.equal(createRes.status, 201);
    const code = createRes.json.code;
    assert.ok(code);
    createdRoomCodes.push(code);
    assert.equal(createRes.json.room.me.isOrganizer, true);

    // 3. Ana pre-adds Beto (no PIN yet)
    const addBeto = await ana.request(`/api/rooms/${code}/participants`, {
      method: "POST",
      body: JSON.stringify({ name: "Beto" }),
    });
    assert.equal(addBeto.status, 201);

    // 4. Cannot draw with only 2 participants
    const prematureDraw = await ana.request(`/api/rooms/${code}/draw`, {
      method: "POST",
    });
    assert.equal(prematureDraw.status, 400);

    // 5. Public room info exposes pendingClaimNames without leaking secrets
    const publicInfo = await beto.request(`/api/rooms/${code}`);
    assert.equal(publicInfo.status, 200);
    assert.equal(publicInfo.json.authenticated, false);
    assert.deepEqual(publicInfo.json.roomInfo.pendingClaimNames, ["Beto"]);

    // 6. Beto claims seat by choosing PIN 2222
    const betoJoin = await beto.request(`/api/rooms/${code}/enter`, {
      method: "POST",
      body: JSON.stringify({ name: "Beto", pin: "2222" }),
    });
    assert.equal(betoJoin.status, 200);
    assert.equal(betoJoin.json.room.me.name, "Beto");

    // 7. Wrong PIN for Beto is rejected (401)
    const badLogin = await outsider.request(`/api/rooms/${code}/enter`, {
      method: "POST",
      body: JSON.stringify({ name: "Beto", pin: "9999" }),
    });
    assert.equal(badLogin.status, 401);

    // 8. Carla joins directly with PIN 3333 and updates wishlist
    const carlaJoin = await carla.request(`/api/rooms/${code}/enter`, {
      method: "POST",
      body: JSON.stringify({
        name: "Carla",
        pin: "3333",
        wishlist: "Chocolates oscuros y tazas",
      }),
    });
    assert.equal(carlaJoin.status, 200);
    const carlaId = carlaJoin.json.room.me.id;

    // 9. Non-organizer cannot run draw (403)
    const forbiddenDraw = await carla.request(`/api/rooms/${code}/draw`, {
      method: "POST",
    });
    assert.equal(forbiddenDraw.status, 403);

    // 10. Organizer Ana runs the official draw
    const drawRes = await ana.request(`/api/rooms/${code}/draw`, {
      method: "POST",
    });
    assert.equal(drawRes.status, 200);
    assert.equal(drawRes.json.room.status, "drawn");

    // 11. Outsider cannot join after draw (403)
    const lateJoin = await outsider.request(`/api/rooms/${code}/enter`, {
      method: "POST",
      body: JSON.stringify({ name: "Diego", pin: "4444" }),
    });
    assert.equal(lateJoin.status, 403);

    // 12. Each participant sees a valid unique assignment and never themselves
    const [anaRoom, betoRoom, carlaRoom] = await Promise.all([
      ana.request(`/api/rooms/${code}`),
      beto.request(`/api/rooms/${code}`),
      carla.request(`/api/rooms/${code}`),
    ]);
    const views = [anaRoom.json.room, betoRoom.json.room, carlaRoom.json.room];
    const assignedReceivers = new Set();
    for (const view of views) {
      assert.ok(view.assignment, "every participant must have an assignment");
      assert.notEqual(view.assignment.receiverId, view.me.id);
      assert.equal("assignments" in view, false, "must never leak full assignments map");
      assignedReceivers.add(view.assignment.receiverId);
    }
    assert.equal(assignedReceivers.size, 3);

    // 13. Reveal match persists hasRevealed = true
    const revealRes = await ana.request(`/api/rooms/${code}/me`, {
      method: "PATCH",
      body: JSON.stringify({ hasRevealed: true }),
    });
    assert.equal(revealRes.status, 200);
    assert.equal(revealRes.json.room.assignment.hasRevealed, true);

    // 14. Anonymous chat: Ana sends to her assigned receiver
    const anaTargetId = anaRoom.json.room.assignment.receiverId;
    const targetClient = anaTargetId === betoRoom.json.room.me.id ? beto : carla;
    const thirdClient = targetClient === beto ? carla : beto;

    const msgFromGiver = await ana.request(`/api/rooms/${code}/chat`, {
      method: "POST",
      body: JSON.stringify({
        kind: "giving",
        content: "Hola, ¿qué color prefieres para tu regalo?",
      }),
    });
    assert.equal(msgFromGiver.status, 201);

    // Target sees it under "receiving" with anonymous label and NO leak of "Ana"
    const targetChat = await targetClient.request(`/api/rooms/${code}/chat`);
    assert.equal(targetChat.status, 200);
    const receivingThread = targetChat.json.threads.find(
      (t) => t.kind === "receiving"
    );
    assert.equal(receivingThread.counterpartLabel, "Tu Amigo Secreto");
    assert.equal(receivingThread.messages.length, 1);
    assert.equal(
      receivingThread.messages[0].content,
      "Hola, ¿qué color prefieres para tu regalo?"
    );
    assert.equal(receivingThread.messages[0].isMine, false);
    assert.equal(JSON.stringify(receivingThread).includes("Ana"), false);

    // Third participant must NOT see Ana's message in their receiving thread
    const thirdChat = await thirdClient.request(`/api/rooms/${code}/chat`);
    const thirdReceiving = thirdChat.json.threads.find(
      (t) => t.kind === "receiving"
    );
    assert.equal(thirdReceiving.messages.length, 0);

    // Target replies anonymously to their Secret Santa
    const replyRes = await targetClient.request(`/api/rooms/${code}/chat`, {
      method: "POST",
      body: JSON.stringify({
        kind: "receiving",
        content: "¡Me encanta el color azul!",
      }),
    });
    assert.equal(replyRes.status, 201);

    // Ana sees the reply in her "giving" thread
    const anaChat = await ana.request(`/api/rooms/${code}/chat`);
    const anaGiving = anaChat.json.threads.find((t) => t.kind === "giving");
    assert.equal(anaGiving.messages.length, 2);
    assert.equal(anaGiving.messages[1].content, "¡Me encanta el color azul!");
    assert.equal(anaGiving.messages[1].isMine, false);

    // 15. Organizer resets Carla's PIN; old PIN fails, new PIN works
    const resetRes = await ana.request(
      `/api/rooms/${code}/participants/${carlaId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ action: "reset_pin" }),
      }
    );
    assert.equal(resetRes.status, 200);

    const carlaReclaim = await outsider.request(`/api/rooms/${code}/enter`, {
      method: "POST",
      body: JSON.stringify({ name: "Carla", pin: "7777" }),
    });
    assert.equal(
      carlaReclaim.status,
      200,
      `carlaReclaim failed: ${JSON.stringify(carlaReclaim.json)}`
    );

    const carlaOldPin = await outsider.request(`/api/rooms/${code}/enter`, {
      method: "POST",
      body: JSON.stringify({ name: "Carla", pin: "3333" }),
    });
    assert.equal(carlaOldPin.status, 401);

    // 16. Organizer completes event -> chat becomes read-only (403)
    const completeRes = await ana.request(`/api/rooms/${code}/complete`, {
      method: "POST",
    });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.json.room.status, "completed");

    const lockedChatRes = await ana.request(`/api/rooms/${code}/chat`, {
      method: "POST",
      body: JSON.stringify({ kind: "giving", content: "Mensaje tardío" }),
    });
    assert.equal(lockedChatRes.status, 403);

    // 17. Room SSR page renders 200 cleanly
    const roomPage = await ana.request(`/sala/${code}`);
    assert.equal(roomPage.status, 200);
    assert.match(roomPage.text, /Navidad Prueba E2E/);
  });
});
