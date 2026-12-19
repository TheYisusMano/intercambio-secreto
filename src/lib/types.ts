export type RoomStatus = "open" | "drawn" | "completed";

export type SenderRole = "GIVER" | "RECEIVER";

export interface ParticipantRecord {
  id: string;
  name: string;
  pinHash: string | null;
  isOrganizer: boolean;
  isParticipating: boolean;
  wishlist: string;
  hasRevealed: boolean;
  avatarColor: string;
  joinedAt: string;
}

export interface RoomRecord {
  code: string;
  name: string;
  budget: string | null;
  eventDate: string | null;
  description: string | null;
  status: RoomStatus;
  createdAt: string;
  drawnAt: string | null;
  organizerParticipantId: string;
  participants: ParticipantRecord[];
  /** Map of giverParticipantId -> receiverParticipantId. Server-only! */
  assignments: Record<string, string>;
}

export interface ChatMessageRecord {
  id: string;
  threadId: string;
  senderRole: SenderRole;
  content: string;
  createdAt: string;
}

export interface PublicParticipant {
  id: string;
  name: string;
  isOrganizer: boolean;
  isParticipating: boolean;
  hasPin: boolean;
  hasRevealed: boolean;
  avatarColor: string;
  joinedAt: string;
}

export interface PublicRoomView {
  code: string;
  name: string;
  budget: string | null;
  eventDate: string | null;
  description: string | null;
  status: RoomStatus;
  createdAt: string;
  drawnAt: string | null;
  me: {
    id: string;
    name: string;
    isOrganizer: boolean;
    isParticipating: boolean;
    wishlist: string;
    hasRevealed: boolean;
    avatarColor: string;
  };
  participants: PublicParticipant[];
  assignment: {
    receiverId: string;
    receiverName: string;
    receiverAvatarColor: string;
    receiverWishlist: string;
    hasRevealed: boolean;
  } | null;
}

export interface ChatThreadView {
  kind: "giving" | "receiving";
  threadId: string;
  myRole: SenderRole;
  counterpartLabel: string;
  counterpartAvatarColor: string | null;
  counterpartWishlist: string | null;
  canSend: boolean;
  messages: Array<{
    id: string;
    senderRole: SenderRole;
    isMine: boolean;
    content: string;
    createdAt: string;
  }>;
}
