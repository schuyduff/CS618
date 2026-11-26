import ChatMessage from "../models/ChatMessage.js";

export const DEFAULT_ROOM = "public";
export const MAX_MESSAGE_LENGTH = 500;
const ROOM_PATTERN = /^[a-z0-9_-]{1,30}$/;

const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 });

// "/join Dessert" -> { name: "join", args: ["Dessert"] }; plain text -> null.
export function parseCommand(text) {
  if (typeof text !== "string" || !text.startsWith("/")) return null;
  const [name, ...args] = text.slice(1).trim().split(/\s+/);
  return { name: (name || "").toLowerCase(), args };
}

export function normalizeRoom(name) {
  const room = String(name ?? "").trim().toLowerCase();
  if (!ROOM_PATTERN.test(room)) {
    throw badRequest("Room names are 1-30 chars: letters, digits, - or _");
  }
  return room;
}

export async function saveMessage({ room, username, text }) {
  const body = typeof text === "string" ? text.trim() : "";
  if (!body) throw badRequest("Message cannot be empty");
  if (body.length > MAX_MESSAGE_LENGTH) {
    throw badRequest(`Message must be at most ${MAX_MESSAGE_LENGTH} characters`);
  }
  const msg = await ChatMessage.create({ room: normalizeRoom(room), username, text: body });
  return toPublicMessage(msg);
}

// Oldest-first, so the client can render the replay as-is.
export async function getRecentMessages(room, limit = 50) {
  const msgs = await ChatMessage.find({ room: normalizeRoom(room) })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit);
  return msgs.reverse().map(toPublicMessage);
}

export function toPublicMessage(msg) {
  return {
    _id: String(msg._id),
    room: msg.room,
    username: msg.username,
    text: msg.text,
    createdAt: msg.createdAt,
  };
}
