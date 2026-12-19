import { randomInt } from "node:crypto";

/**
 * Generates a single-cycle Secret Santa permutation (Sattolo's algorithm)
 * so nobody draws themselves and every participant forms one continuous loop.
 */
export function buildSecretSantaAssignments(
  participantIds: string[]
): Record<string, string> {
  if (participantIds.length < 3) {
    throw new Error("Se necesitan al menos 3 participantes para hacer el sorteo.");
  }

  const order = [...participantIds];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }

  const assignments: Record<string, string> = {};
  for (let i = 0; i < order.length; i += 1) {
    const giver = order[i];
    const receiver = order[(i + 1) % order.length];
    assignments[giver] = receiver;
  }
  return assignments;
}

export function getThreadId(giverId: string, receiverId: string): string {
  return `${giverId}__${receiverId}`;
}
