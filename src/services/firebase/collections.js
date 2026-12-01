
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";

import { db } from "./firebase";

// Available collection categories
export const COLLECTION_CATEGORIES = [
  {
    id: "books",
    name: "Books",
    icon: "BookOpen",
  },
  {
    id: "movies",
    name: "Movies",
    icon: "Clapperboard",
  },
  {
    id: "music",
    name: "Music",
    icon: "Disc3",
  },
  {
    id: "games",
    name: "Games",
    icon: "Gamepad2",
  },
];

// Available formats for each category
export const COLLECTION_FORMATS = {
  books: ["Physical", "Ebook", "Audiobook"],
  movies: ["DVD", "Blu-ray", "4K UHD", "Digital"],
  music: ["Vinyl", "CD", "Digital"],
  games: ["Physical", "Digital"],
};

export const COLLECTION_RATING_MAX = 5;
export const COLLECTION_RATING_STEP = 0.5;

// Validate a rating on the five-star scale
function validateRating(value, label) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const rating = Number(value);

  if (
    !Number.isFinite(rating) ||
    rating < 0 ||
    rating > COLLECTION_RATING_MAX ||
    rating * 2 !== Math.round(rating * 2)
  ) {
    throw new Error(
      `${label} must be between 0 and 5 stars, in half-star increments.`
    );
  }

  return rating;
}

// Get the Firestore collection reference
function getItemsCollection(householdId) {
  if (!householdId) {
    throw new Error("A household ID is required.");
  }

  return collection(
    db,
    "households",
    householdId,
    "collections"
  );
}

// Subscribe to items in a category in real time
export function subscribeToCollectionItems(
  householdId,
  category,
  callback
) {
  const itemsQuery = query(
    getItemsCollection(householdId),
    where("category", "==", category)
  );

  return onSnapshot(itemsQuery, (snapshot) => {
    const items = snapshot.docs.map((document) => ({
      id: document.id,
      ...document.data(),
    }));

    callback(items);
  });
}

// Add a new item
export async function addCollectionItem(householdId, itemData) {
  const itemsCollection = getItemsCollection(householdId);

  const newItem = {
    title: itemData.title?.trim() || "",
    creator: itemData.creator?.trim() || "",
    category: itemData.category || "",
    format: itemData.format || "",
    genre: itemData.genre || "",
    platform: itemData.platform || "",
    owner: itemData.owner || "Both",
    releaseYear: itemData.releaseYear || "",
    externalRating: validateRating(
      itemData.externalRating,
      "Internet rating"
    ),
    externalRatingSource: itemData.externalRatingSource || "",
    maddieRating: validateRating(
      itemData.maddieRating,
      "Maddie's rating"
    ),
    nickRating: validateRating(
      itemData.nickRating,
      "Nick's rating"
    ),
    ratingScale: 5,
    notes: itemData.notes?.trim() || "",
    coverImageUrl: itemData.coverImageUrl || "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const documentRef = await addDoc(itemsCollection, newItem);

  return documentRef.id;
}

// Update an existing item
export async function updateCollectionItem(
  householdId,
  itemId,
  itemData
) {
  const itemRef = doc(
    db,
    "households",
    householdId,
    "collections",
    itemId
  );

  const updatedItem = {
    ...itemData,
    externalRating: validateRating(
      itemData.externalRating,
      "Internet rating"
    ),
    maddieRating: validateRating(
      itemData.maddieRating,
      "Maddie's rating"
    ),
    nickRating: validateRating(
      itemData.nickRating,
      "Nick's rating"
    ),
    ratingScale: 5,
    updatedAt: serverTimestamp(),
  };

  if (typeof updatedItem.title === "string") {
    updatedItem.title = updatedItem.title.trim();
  }

  if (typeof updatedItem.creator === "string") {
    updatedItem.creator = updatedItem.creator.trim();
  }

  if (typeof updatedItem.notes === "string") {
    updatedItem.notes = updatedItem.notes.trim();
  }

  await updateDoc(itemRef, updatedItem);
}

// Delete an item
export async function deleteCollectionItem(householdId, itemId) {
  const itemRef = doc(
    db,
    "households",
    householdId,
    "collections",
    itemId
  );

  await deleteDoc(itemRef);
}
