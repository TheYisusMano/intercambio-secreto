import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSecretSantaAssignments, getThreadId } from "../src/lib/draw.ts";
import {
  generateRoomCode,
  hashPin,
  signSessionToken,
  verifyPin,
  verifySessionToken,
} from "../src/lib/crypto.ts";

describe("Secret Santa Draw (buildSecretSantaAssignments)", () => {
  it("throws when fewer than 3 participants", () => {
    assert.throws(() => buildSecretSantaAssignments([]), /al menos 3/);
    assert.throws(() => buildSecretSantaAssignments(["a"]), /al menos 3/);
    assert.throws(() => buildSecretSantaAssignments(["a", "b"]), /al menos 3/);
  });

  for (const count of [3, 4, 8, 25]) {
    it(`creates a valid derangement with single cycle for ${count} participants`, () => {
      const ids = Array.from({ length: count }, (_, i) => `user-${i + 1}`);
      for (let round = 0; round < 20; round += 1) {
        const map = buildSecretSantaAssignments(ids);
        assert.equal(Object.keys(map).length, count);

        const receivers = new Set();
        for (const giver of ids) {
          const receiver = map[giver];
          assert.ok(receiver, "every participant must have a receiver");
          assert.notEqual(giver, receiver, "nobody can draw themselves");
          assert.ok(ids.includes(receiver));
          receivers.add(receiver);
        }
        assert.equal(receivers.size, count, "every participant receives once");

        // Verify single Hamiltonian cycle (Sattolo)
        let cursor = ids[0];
        const visited = new Set();
        for (let step = 0; step < count; step += 1) {
          assert.ok(!visited.has(cursor));
          visited.add(cursor);
          cursor = map[cursor];
        }
        assert.equal(cursor, ids[0]);
        assert.equal(visited.size, count);
      }
    });
  }

  it("formats thread ids consistently", () => {
    assert.equal(getThreadId("giver-1", "receiver-2"), "giver-1__receiver-2");
  });
});

describe("PIN Hashing & Session Tokens", () => {
  it("hashes and verifies 4-digit PINs with unique salts", () => {
    const hashA = hashPin("1234");
    const hashB = hashPin("1234");
    assert.notEqual(hashA, hashB);
    assert.equal(verifyPin("1234", hashA), true);
    assert.equal(verifyPin("1234", hashB), true);
    assert.equal(verifyPin("0000", hashA), false);
    assert.equal(verifyPin("123", hashA), false);
    assert.equal(verifyPin("1234", "malformed"), false);
  });

  it("signs and verifies session tokens and rejects tampering or expiry", () => {
    const token = signSessionToken({
      roomCode: "K8M4P2",
      participantId: "p-1",
      exp: Date.now() + 60_000,
    });
    const decoded = verifySessionToken(token);
    assert.deepEqual(
      { roomCode: decoded?.roomCode, participantId: decoded?.participantId },
      { roomCode: "K8M4P2", participantId: "p-1" }
    );

    const [payload, sig] = token.split(".");
    const tamperedSig = `${sig.slice(0, -1)}${sig.endsWith("A") ? "B" : "A"}`;
    assert.equal(verifySessionToken(`${payload}.${tamperedSig}`), null);

    const expired = signSessionToken({
      roomCode: "K8M4P2",
      participantId: "p-1",
      exp: Date.now() - 1000,
    });
    assert.equal(verifySessionToken(expired), null);
  });

  it("generates 6-char room codes without ambiguous characters", () => {
    for (let i = 0; i < 30; i += 1) {
      const code = generateRoomCode(6);
      assert.match(code, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
    }
  });
});
