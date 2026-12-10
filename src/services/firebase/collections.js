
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

// ========================================
// COLLECTION CATEGORIES
// ========================================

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

// ========================================
// COLLECTION FORMATS
// ========================================

export const COLLECTION_FORMATS = {
  books: ["Physical", "Ebook", "Audiobook"],
  movies: ["DVD", "Blu-ray", "4K UHD", "Digital"],
  music: ["Vinyl", "CD", "Digital"],
  games: ["Physical", "Digital"],
};

// ========================================
// COLLECTION STATUSES
// ========================================

export const COLLECTION_STATUSES = {
  OWNED: "owned",
};

// ========================================
// RATINGS
// ========================================

export const COLLECTION_RATING_MAX = 5;
export const COLLECTION_RATING_STEP = 0.5;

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

// ========================================
// FIRESTORE REFERENCES
// ========================================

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

// ========================================
// SUBSCRIBE TO COLLECTION ITEMS
// ========================================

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
      // Existing items without a status are treated as owned.
      status:
        document.data().status || COLLECTION_STATUSES.OWNED,
    }));

    callback(items);
  });
}

// ========================================
// ADD COLLECTION ITEM
// ========================================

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
    status: COLLECTION_STATUSES.OWNED,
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

// ========================================
// UPDATE COLLECTION ITEM
// ========================================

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
    updatedAt: serverTimestamp(),
  };

  // Only validate ratings when they are included in the update.
  if (Object.prototype.hasOwnProperty.call(itemData, "externalRating")) {
    updatedItem.externalRating = validateRating(
      itemData.externalRating,
      "Internet rating"
    );
  }

  if (Object.prototype.hasOwnProperty.call(itemData, "maddieRating")) {
    updatedItem.maddieRating = validateRating(
      itemData.maddieRating,
      "Maddie's rating"
    );
  }

  if (Object.prototype.hasOwnProperty.call(itemData, "nickRating")) {
    updatedItem.nickRating = validateRating(
      itemData.nickRating,
      "Nick's rating"
    );
  }

  if (
    Object.prototype.hasOwnProperty.call(itemData, "externalRating") ||
    Object.prototype.hasOwnProperty.call(itemData, "maddieRating") ||
    Object.prototype.hasOwnProperty.call(itemData, "nickRating")
  ) {
    updatedItem.ratingScale = 5;
  }

  if (typeof updatedItem.title === "string") {
    updatedItem.title = updatedItem.title.trim();
  }

  if (typeof updatedItem.creator === "string") {
    updatedItem.creator = updatedItem.creator.trim();
  }

  if (typeof updatedItem.notes === "string") {
    updatedItem.notes = updatedItem.notes.trim();
  }

  // Collections now only contains items we own.
  if (Object.prototype.hasOwnProperty.call(itemData, "status")) {
    updatedItem.status = COLLECTION_STATUSES.OWNED;
  }

  await updateDoc(itemRef, updatedItem);
}

// ========================================
// DELETE COLLECTION ITEM
// ========================================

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
