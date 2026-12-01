
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { db } from "./firebase";

export const RECIPE_CATEGORIES = [
  "Breakfast",
  "Main",
  "Dessert",
  "Snack",
  "Side",
  "Drink",
  "Other",
];

export const RECIPE_DIFFICULTIES = [
  "Easy",
  "Intermediate",
  "Advanced",
];

export const RECIPE_RATING_MAX = 5;
export const RECIPE_RATING_STEP = 0.5;

function getRecipesCollection(householdId) {
  if (!householdId) {
    throw new Error("A household ID is required.");
  }

  return collection(db, "households", householdId, "recipes");
}

function validateRating(value, label) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const rating = Number(value);

  if (
    !Number.isFinite(rating) ||
    rating < 0 ||
    rating > RECIPE_RATING_MAX ||
    rating * 2 !== Math.round(rating * 2)
  ) {
    throw new Error(
      `${label} must be between 0 and 5 stars, in half-star increments.`
    );
  }

  return rating;
}

export function subscribeToRecipes(householdId, callback) {
  return onSnapshot(
    getRecipesCollection(householdId),
    (snapshot) => {
      const recipes = snapshot.docs.map((recipeDoc) => {
        const recipe = {
          id: recipeDoc.id,
          ...recipeDoc.data(),
        };

        if (recipe.category === "Lunch" || recipe.category === "Dinner") {
          recipe.category = "Main";
        }

        return recipe;
      });

      recipes.sort((a, b) =>
        (a.name || "").localeCompare(b.name || "")
      );

      callback(recipes);
    }
  );
}

export async function addRecipe(householdId, recipeData) {
  if (!recipeData.name?.trim()) {
    throw new Error("Please enter a recipe name.");
  }

  const recipeRef = doc(getRecipesCollection(householdId));

  const newRecipe = {
    name: recipeData.name.trim(),
    description: recipeData.description?.trim() || "",
    category: recipeData.category || "Main",
    difficulty: recipeData.difficulty || "Easy",
    prepTime: recipeData.prepTime || "",
    cookTime: recipeData.cookTime || "",
    servings: recipeData.servings || "",
    ingredients: recipeData.ingredients || [],
    instructions: recipeData.instructions || [],
    sourceUrl: recipeData.sourceUrl?.trim() || "",
    imageUrl: recipeData.imageUrl?.trim() || "",
    notes: recipeData.notes?.trim() || "",
    isFavorite: Boolean(recipeData.isFavorite),
    maddieRating: validateRating(recipeData.maddieRating, "Maddie's rating"),
    nickRating: validateRating(recipeData.nickRating, "Nick's rating"),
    ratingScale: 5,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(recipeRef, newRecipe);

  return recipeRef.id;
}

export async function updateRecipe(
  householdId,
  recipeId,
  recipeData
) {
  if (!recipeData.name?.trim()) {
    throw new Error("Please enter a recipe name.");
  }

  const recipeRef = doc(
    db,
    "households",
    householdId,
    "recipes",
    recipeId
  );

  const category =
    recipeData.category === "Lunch" || recipeData.category === "Dinner"
      ? "Main"
      : recipeData.category;

  await updateDoc(recipeRef, {
    ...recipeData,
    name: recipeData.name.trim(),
    category,
    maddieRating: validateRating(recipeData.maddieRating, "Maddie's rating"),
    nickRating: validateRating(recipeData.nickRating, "Nick's rating"),
    ratingScale: 5,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteRecipe(householdId, recipeId) {
  const recipeRef = doc(
    db,
    "households",
    householdId,
    "recipes",
    recipeId
  );

  await deleteDoc(recipeRef);
}
