import { useEffect, useRef, useState } from "react"
import { io } from "socket.io-client"
import { Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth } from "../AuthContext"

// Same-origin by default (Vite/nginx proxy /socket.io → backend), like src/api.js.
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })

export default function Chat() {
  const { user, logout } = useAuth()
  const socketRef = useRef(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState(null)
  const [room, setRoom] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState("")
  const listRef = useRef(null)

  useEffect(() => {
    const s = io(SOCKET_URL, { auth: { token: localStorage.getItem("cs618_token") } })
    let infoId = 0
    const addInfo = ({ text }) =>
      setMessages((prev) => [...prev, { _id: `info-${++infoId}`, info: true, text }])

    s.on("connect", () => {
      setConnected(true)
      setError(null)
    })
    s.on("disconnect", () => setConnected(false))
    s.on("connect_error", (err) => {
      // Server rejected the token (expired / deleted user): same as an API 401.
      if (err.message === "Authentication required") logout()
      else setError(err.message)
    })
    s.on("chat.room", ({ room, history }) => {
      setRoom(room)
      setMessages(history)
    })
    s.on("chat.message", (msg) => setMessages((prev) => [...prev, msg]))
    s.on("chat.info", addInfo)
    socketRef.current = s
    return () => s.disconnect()
  }, [user?._id, logout])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages])

  function handleSubmit(e) {
    e.preventDefault()
    const text = draft.trim()
    if (!text || !connected) return
    socketRef.current.emit("chat.message", text)
    setDraft("")
  }

  return (
    <Card className="mx-auto w-full max-w-3xl gap-4">
      <CardHeader>
        <CardTitle className="font-display text-2xl font-black">
          Kitchen chat {room && <span className="text-primary">#{room}</span>}
        </CardTitle>
        <CardDescription>
          {connected ? "Connected" : error ? `Chat unavailable (${error}), retrying…` : "Connecting…"} · type <code>/join &lt;room&gt;</code> to switch rooms,{" "}
          <code>/help</code> for commands
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <ul
          ref={listRef}
          aria-live="polite"
          aria-label="Chat messages"
          className="h-72 space-y-2 overflow-y-auto rounded-md border bg-muted/40 p-3 text-sm"
        >
          {messages.length === 0 && <li className="italic text-muted-foreground">No messages yet. Say hi!</li>}
          {messages.map((m) =>
            m.info ? (
              <li key={m._id} className="text-center text-xs italic text-muted-foreground">
                {m.text}
              </li>
            ) : (
              <li key={m._id} className={m.username === user.username ? "text-right" : ""}>
                <span className="font-semibold">{m.username}</span>{" "}
                <time className="text-xs text-muted-foreground" dateTime={m.createdAt}>
                  {timeFmt.format(new Date(m.createdAt))}
                </time>
                <p className="whitespace-pre-wrap break-words">{m.text}</p>
              </li>
            ),
          )}
        </ul>
        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            aria-label="Message"
            placeholder={connected ? "Write a message…" : "Connecting…"}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={500}
            disabled={!connected}
          />
          <Button type="submit" disabled={!connected || !draft.trim()}>
            <Send /> Send
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
