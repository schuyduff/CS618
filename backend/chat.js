import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { getUserById } from "./services/userService.js";
import {
  DEFAULT_ROOM,
  getRecentMessages,
  normalizeRoom,
  parseCommand,
  saveMessage,
} from "./services/chatService.js";

const JWT_SECRET = process.env.JWT_SECRET || "cs618-dev-secret";

const HELP =
  "Commands: /join <room> switches rooms, /room shows your current room, /help shows this.";

// Attaches Socket.IO to the HTTP server. Only signed-in users may connect:
// the client passes its JWT as `auth.token` in the handshake.
export function attachChat(httpServer) {
  const io = new Server(httpServer, { cors: { origin: "*" } });

  io.use(async (socket, next) => {
    try {
      const { sub } = jwt.verify(socket.handshake.auth?.token || "", JWT_SECRET);
      const user = await getUserById(sub);
      if (!user) throw new Error("unknown user");
      socket.data.username = user.username;
      next();
    } catch {
      next(new Error("Authentication required"));
    }
  });

  io.on("connection", (socket) => {
    const { username } = socket.data;
    // Sent only to this socket (not saved): command replies, errors, notices.
    const info = (text) => socket.emit("chat.info", { text });

    async function joinRoom(room) {
      if (socket.data.room) {
        socket.leave(socket.data.room);
        socket.to(socket.data.room).emit("chat.info", { text: `${username} left the room` });
      }
      socket.data.room = room;
      socket.join(room);
      const history = await getRecentMessages(room);
      // A newer /join may have landed while history loaded; don't overwrite it.
      if (socket.data.room !== room) return;
      socket.emit("chat.room", { room, history });
      socket.to(room).emit("chat.info", { text: `${username} joined the room` });
    }

    const commands = {
      async join([name]) {
        if (!name) return info("Usage: /join <room>");
        const room = normalizeRoom(name);
        if (room === socket.data.room) return info(`You are already in #${room}`);
        await joinRoom(room);
      },
      room() {
        info(`You are in #${socket.data.room}`);
      },
      help() {
        info(HELP);
      },
    };

    socket.on("chat.message", async (text) => {
      try {
        const cmd = parseCommand(text);
        if (cmd) {
          const handler = Object.hasOwn(commands, cmd.name) && commands[cmd.name];
          return handler ? await handler(cmd.args) : info(`Unknown command /${cmd.name}. ${HELP}`);
        }
        const msg = await saveMessage({ room: socket.data.room, username, text });
        io.to(msg.room).emit("chat.message", msg);
      } catch (err) {
        info(err.statusCode === 400 ? err.message : "Something went wrong, try again");
        if (err.statusCode !== 400) console.error(err);
      }
    });

    socket.on("disconnect", () => {
      if (socket.data.room) {
        socket.to(socket.data.room).emit("chat.info", { text: `${username} left the room` });
      }
    });

    joinRoom(DEFAULT_ROOM).catch((err) => {
      console.error(err);
      info("Could not load chat history");
    });
  });

  return io;
}
