import mongoose from "mongoose";
import Like from "../models/Like.js";
import Recipe, { UPLOADED_IMAGE_PATH } from "../models/Recipe.js";

function httpError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

function badRequest(message) {
  return httpError(400, message);
}

// Validates and normalizes the fields present in `input`; `partial` skips missing ones (PATCH).
function normalize(input = {}, partial = false) {
  const out = {};

  if (!partial || input.title !== undefined) {
    const title = typeof input.title === "string" ? input.title.trim() : "";
    if (!title) throw badRequest("Title is required");
    if (title.length > 120) throw badRequest("Title must be at most 120 characters");
    out.title = title;
  }

  if (!partial || input.ingredients !== undefined) {
    if (!Array.isArray(input.ingredients) || input.ingredients.some((i) => typeof i !== "string")) {
      throw badRequest("Ingredients must be a list of strings");
    }
    const ingredients = input.ingredients.map((i) => i.trim()).filter(Boolean);
    if (ingredients.length === 0) throw badRequest("At least one ingredient is required");
    if (ingredients.length > 100) throw badRequest("At most 100 ingredients allowed");
    if (ingredients.some((i) => i.length > 200)) {
      throw badRequest("Each ingredient must be at most 200 characters");
    }
    out.ingredients = ingredients;
  }

  if (!partial || input.imageUrl !== undefined) {
    const imageUrl = typeof input.imageUrl === "string" ? input.imageUrl.trim() : "";
    if (!imageUrl) throw badRequest("Image URL is required");
    if (UPLOADED_IMAGE_PATH.test(imageUrl)) {
      out.imageUrl = imageUrl;
      return out;
    }
    let protocol;
    try {
      protocol = new URL(imageUrl).protocol;
    } catch {
      throw badRequest("Image URL must be a valid URL");
    }
    if (protocol !== "http:" && protocol !== "https:") {
      throw badRequest("Image URL must start with http:// or https://");
    }
    out.imageUrl = imageUrl;
  }

  return out;
}

async function findOwned(id, userId) {
  const recipe = mongoose.isValidObjectId(id) ? await Recipe.findById(id) : null;
  if (!recipe) throw httpError(404, "Recipe not found");
  if (String(recipe.author) !== String(userId)) {
    throw httpError(403, "You can only modify your own recipes");
  }
  return recipe;
}

export async function createRecipe(input, userId) {
  const recipe = await Recipe.create({ ...normalize(input), author: userId });
  return recipe.populate("author", "username");
}

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  mostLiked: { likeCount: -1, createdAt: -1, _id: -1 },
  leastLiked: { likeCount: 1, createdAt: -1, _id: -1 },
};

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

// Recipes matching `match`, each with likeCount, likedByMe and author { _id, username }.
function recipesWithLikes(match, { sort, viewerId } = {}) {
  const viewer = mongoose.isValidObjectId(viewerId) ? toObjectId(viewerId) : null;
  return Recipe.aggregate([
    { $match: match },
    { $lookup: { from: "likes", localField: "_id", foreignField: "recipe", as: "likes" } },
    { $addFields: { likeCount: { $size: "$likes" }, likedByMe: { $in: [viewer, "$likes.user"] } } },
    { $project: { likes: 0 } },
    { $sort: Object.hasOwn(SORTS, sort) ? SORTS[sort] : SORTS.newest },
    {
      $lookup: {
        from: "users",
        localField: "author",
        foreignField: "_id",
        pipeline: [{ $project: { username: 1 } }],
        as: "author",
      },
    },
    { $unwind: { path: "$author", preserveNullAndEmptyArrays: true } },
  ]);
}

export async function listRecipes({ author, sort } = {}) {
  const match = {};
  if (author !== undefined) {
    if (typeof author !== "string" || !mongoose.isValidObjectId(author)) return [];
    match.author = toObjectId(author);
  }
  // No viewer here, so likedByMe would be false for everyone: leave it out.
  return recipesWithLikes(match, { sort }).project({ likedByMe: 0 });
}

export async function getRecipe(id, viewerId) {
  if (!mongoose.isValidObjectId(id)) return null;
  const [recipe] = await recipesWithLikes({ _id: toObjectId(id) }, { viewerId });
  return recipe || null;
}

async function setLike(id, userId, liked) {
  if (!mongoose.isValidObjectId(id) || !(await Recipe.exists({ _id: id }))) {
    throw httpError(404, "Recipe not found");
  }
  const key = { recipe: id, user: userId };
  if (liked) {
    // Upsert keeps a double like idempotent; the unique index settles concurrent ones.
    await Like.updateOne(key, { $setOnInsert: key }, { upsert: true }).catch((err) => {
      if (err.code !== 11000) throw err;
    });
  } else {
    await Like.deleteOne(key);
  }
  return { likeCount: await Like.countDocuments({ recipe: id }), likedByMe: liked };
}

export const likeRecipe = (id, userId) => setLike(id, userId, true);
export const unlikeRecipe = (id, userId) => setLike(id, userId, false);

export async function updateRecipe(id, userId, updates) {
  const recipe = await findOwned(id, userId);
  recipe.set(normalize(updates, true));
  await recipe.save();
  return recipe.populate("author", "username");
}

export async function deleteRecipe(id, userId) {
  const recipe = await findOwned(id, userId);
  await recipe.deleteOne();
  await Like.deleteMany({ recipe: recipe._id });
}
