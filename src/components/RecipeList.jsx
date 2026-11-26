import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Heart } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { fetchPosts, fetchRecipes } from "../api"
import { useAuth } from "../AuthContext"
import Chat from "./Chat"
import { FormError } from "./FormBits"

function RecipeCard({ recipe }) {
  const likes = recipe.likeCount ?? 0
  return (
    <Link to={`/recipes/${recipe._id}`} className="group block pb-6">
      <div className="relative">
        <img
          src={recipe.imageUrl}
          alt={recipe.title}
          loading="lazy"
          className="aspect-[3/4] w-full bg-background object-cover transition-opacity group-hover:opacity-90"
        />
        <p className="absolute right-2 top-2 flex items-center gap-1 bg-background/90 px-2 py-1 font-sans text-xs font-bold">
          <Heart aria-hidden="true" className="size-3.5 text-primary" />
          <span aria-hidden="true">{likes}</span>
          <span className="sr-only">
            {likes} like{likes === 1 ? "" : "s"}
          </span>
        </p>
        <h2 className="absolute inset-x-4 -bottom-6 bg-gold px-3 py-3 text-center font-sans text-xs font-bold uppercase leading-snug tracking-[0.2em] text-gold-foreground group-hover:underline">
          {recipe.title}
        </h2>
      </div>
    </Link>
  )
}

export function BlogPosts() {
  const { data, isLoading, isError, error } = useQuery({ queryKey: ["posts"], queryFn: fetchPosts })

  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <h2 className="mb-6 border-b-4 border-primary pb-3 font-display text-3xl font-bold">From the blog</h2>
      <FormError message={isError && `Couldn’t load posts: ${error.message}`} />
      {isLoading && <Skeleton className="h-16 w-full" />}
      {data?.length === 0 && <p className="italic text-muted-foreground">No blog posts yet.</p>}
      <ul className="divide-y">
        {data?.map((post) => (
          <li key={post._id} className="py-4">
            <Link to={`/posts/${post._id}`} className="font-display text-xl font-bold hover:text-primary hover:underline">
              {post.title}
            </Link>
            <p className="text-sm italic text-muted-foreground">{new Date(post.createdAt).toLocaleDateString()}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function RecipeList() {
  const { user } = useAuth()
  const [sort, setSort] = useState("newest")
  // The server orders the list (likes counted by aggregation); never re-sort here.
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["recipes", sort],
    queryFn: () => fetchRecipes({ sort }),
  })

  return (
    <>
      <p className="px-4 py-10 text-center font-sans text-sm font-semibold uppercase tracking-[0.25em] sm:text-base">
        Simple recipes made for{" "}
        <span className="font-script text-2xl normal-case tracking-normal text-primary sm:text-3xl">
          real, actual, everyday life.
        </span>
      </p>
      {user && (
        <section className="px-4 pb-12">
          <Chat />
        </section>
      )}
      <section className="bg-muted px-4 py-12">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 flex items-center justify-end gap-2">
            <Label htmlFor="recipe-sort">Sort by</Label>
            <select
              id="recipe-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="newest">Newest</option>
              <option value="mostLiked">Most liked</option>
              <option value="leastLiked">Least liked</option>
            </select>
          </div>
          <FormError message={isError && `Couldn’t load recipes: ${error.message}`} />
          {data?.length === 0 && (
            <p className="text-center italic text-muted-foreground">
              No recipes yet.{" "}
              <Link to="/new" className="text-primary underline-offset-4 hover:underline">
                Share the first one!
              </Link>
            </p>
          )}
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {isLoading &&
              [0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[3/4] w-full rounded-none" />)}
            {data?.map((recipe) => <RecipeCard key={recipe._id} recipe={recipe} />)}
          </div>
        </div>
      </section>
      <BlogPosts />
    </>
  )
}
