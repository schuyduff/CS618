import { Router } from "express";
import {
  createRecipe,
  deleteRecipe,
  getRecipe,
  likeRecipe,
  listRecipes,
  unlikeRecipe,
  updateRecipe,
} from "../services/recipeService.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// Express 4 does not forward rejected promises to the error handler on its own.
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

router.get(
  "/",
  wrap(async (req, res) => {
    const recipes = await listRecipes({ author: req.query.author, sort: req.query.sort });
    res.json({ count: recipes.length, recipes });
  })
);

router.get(
  "/:id",
  // req.userId comes from the app-wide optionalAuth in server.js.
  wrap(async (req, res) => {
    const recipe = await getRecipe(req.params.id, req.userId);
    if (!recipe) return res.status(404).json({ error: "Recipe not found" });
    res.json(recipe);
  })
);

router.post(
  "/",
  requireAuth,
  wrap(async (req, res) => {
    const recipe = await createRecipe(req.body, req.userId);
    // Milestone 3: broadcast to every connected browser; the client shows a
    // popup linking to /recipes/:id (and skips it for the recipe's author).
    req.app.get("notifications")?.emit("recipe.created", {
      _id: recipe._id,
      title: recipe.title,
      author: { _id: recipe.author._id, username: recipe.author.username },
    });
    res.status(201).json(recipe);
  })
);

router.patch(
  "/:id",
  requireAuth,
  wrap(async (req, res) => {
    res.json(await updateRecipe(req.params.id, req.userId, req.body));
  })
);

router.delete(
  "/:id",
  requireAuth,
  wrap(async (req, res) => {
    await deleteRecipe(req.params.id, req.userId);
    res.status(204).end();
  })
);

router.put(
  "/:id/like",
  requireAuth,
  wrap(async (req, res) => {
    res.json(await likeRecipe(req.params.id, req.userId));
  })
);

router.delete(
  "/:id/like",
  requireAuth,
  wrap(async (req, res) => {
    res.json(await unlikeRecipe(req.params.id, req.userId));
  })
);

export default router;
