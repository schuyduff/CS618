import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { io } from "socket.io-client"
import { ChefHat, X } from "lucide-react"
import { useAuth } from "../AuthContext"

// Same-origin by default (Vite/nginx proxy /socket.io → backend), like Chat.jsx.
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || ""
const AUTO_HIDE_MS = 15000

// Milestone 3: listens for the backend's "recipe.created" broadcast and shows
// a popup with the new recipe's title; clicking it opens the recipe page.
export default function RecipeNotifications() {
  const { user } = useAuth()
  const [popups, setPopups] = useState([])
  const userId = user?._id

  const dismiss = (id) => setPopups((prev) => prev.filter((p) => p._id !== id))

  useEffect(() => {
    const s = io(`${SOCKET_URL}/notifications`)
    s.on("recipe.created", (recipe) => {
      if (recipe.author?._id === userId) return // no popup for your own recipe
      setPopups((prev) => [...prev, recipe])
      setTimeout(() => dismiss(recipe._id), AUTO_HIDE_MS)
    })
    return () => s.disconnect()
  }, [userId])

  return (
    <div role="status" aria-live="polite" className="fixed right-4 bottom-4 z-50 flex w-80 flex-col gap-2">
      {popups.map((p) => (
        <div key={p._id} className="relative rounded-lg border bg-card text-card-foreground shadow-lg">
          <Link to={`/recipes/${p._id}`} onClick={() => dismiss(p._id)} className="flex gap-3 p-4 pr-10 hover:bg-muted/50">
            <ChefHat className="mt-0.5 size-5 shrink-0 text-primary" />
            <span>
              <span className="block font-sans text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">
                New recipe by {p.author?.username ?? "someone"}
              </span>
              <span className="block font-semibold">{p.title}</span>
              <span className="text-sm text-primary underline">View recipe →</span>
            </span>
          </Link>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismiss(p._id)}
            className="absolute top-2 right-2 rounded p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
