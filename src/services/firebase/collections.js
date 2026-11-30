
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
    externalRating: itemData.externalRating ?? null,
    externalRatingSource: itemData.externalRatingSource || "",
    maddieRating: itemData.maddieRating ?? null,
    nickRating: itemData.nickRating ?? null,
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
