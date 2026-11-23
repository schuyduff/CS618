// Same-origin by default: Vite dev server proxies /api -> backend :3000,
// so the browser never sends a cross-origin request (no CORS, works in
// Codespaces regardless of the forwarded *.app.github.dev host).
// Override with VITE_API_URL only when the backend is served elsewhere.
const API_URL = import.meta.env.VITE_API_URL || "/api"

function getToken() {
  return localStorage.getItem("cs618_token")
}

function authHeaders(extra = {}) {
  const token = getToken()
  return token
    ? { ...extra, Authorization: `Bearer ${token}` }
    : extra
}

async function handle(res) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    if (res.status === 401) {
      localStorage.removeItem("cs618_token")
      window.location.href = "/login"
    }
    throw new Error(body.error || `Request failed with status ${res.status}`)
  }
  if (res.status === 204) return null
  return res.json()
}

export async function fetchRecipes({ author, sort } = {}) {
  const params = new URLSearchParams()
  if (author) params.set("author", author)
  if (sort) params.set("sort", sort)
  const query = params.size ? `?${params}` : ""
  const res = await fetch(`${API_URL}/recipes${query}`)
  const body = await handle(res)
  return body.recipes
}

export async function fetchRecipe(id) {
  // Auth header is optional here; it only makes likedByMe per-viewer.
  const res = await fetch(`${API_URL}/recipes/${encodeURIComponent(id)}`, { headers: authHeaders() })
  return handle(res)
}

// Both resolve to { likeCount, likedByMe } and are idempotent server-side.
export async function likeRecipe(id) {
  const res = await fetch(`${API_URL}/recipes/${encodeURIComponent(id)}/like`, {
    method: "PUT",
    headers: authHeaders(),
  })
  return handle(res)
}

export async function unlikeRecipe(id) {
  const res = await fetch(`${API_URL}/recipes/${encodeURIComponent(id)}/like`, {
    method: "DELETE",
    headers: authHeaders(),
  })
  return handle(res)
}

export async function createRecipe(data) {
  const res = await fetch(`${API_URL}/recipes`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(data),
  })
  return handle(res)
}

// Sends the file as the raw request body; resolves to { url } usable as a recipe imageUrl.
export async function uploadImage(file) {
  const res = await fetch(`${API_URL}/images`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": file.type }),
    body: file,
  })
  return handle(res)
}

export async function updateRecipe(id, data) {
  const res = await fetch(`${API_URL}/recipes/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(data),
  })
  return handle(res)
}

export async function deleteRecipe(id) {
  const res = await fetch(`${API_URL}/recipes/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: authHeaders(),
  })
  return handle(res)
}

export async function signup({ username, email, password }) {
  const res = await fetch(`${API_URL}/users/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password }),
  })
  return handle(res)
}

export async function login({ identifier, password }) {
  const res = await fetch(`${API_URL}/users/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password }),
  })
  return handle(res)
}

export async function fetchPosts() {
  const res = await fetch(`${API_URL}/posts`)
  const body = await handle(res)
  return body.posts
}

export async function fetchPost(id) {
  const res = await fetch(`${API_URL}/posts/${encodeURIComponent(id)}`)
  return handle(res)
}

export async function createPost(data) {
  const res = await fetch(`${API_URL}/posts`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(data),
  })
  return handle(res)
}

export async function trackEvent({ postId, session, action }) {
  const res = await fetch(`${API_URL}/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ postId, session, action }),
  })
  return handle(res)
}

export async function fetchTotalViews(postId) {
  const res = await fetch(`${API_URL}/events/totalViews/${encodeURIComponent(postId)}`)
  return handle(res)
}

export async function fetchDailyViews(postId) {
  const res = await fetch(`${API_URL}/events/dailyViews/${encodeURIComponent(postId)}`)
  return handle(res)
}
