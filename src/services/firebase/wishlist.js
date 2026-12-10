
import {
  addDoc,
  arrayRemove,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import { db } from "./firebase";

// ========================================
// FIRESTORE REFERENCES
// ========================================

function getWishlistItemsCollection(householdId) {
  if (!householdId) {
    throw new Error("A household ID is required.");
  }

  return collection(
    db,
    "households",
    householdId,
    "wishlistItems"
  );
}

function getWishlistListsCollection(householdId) {
  if (!householdId) {
    throw new Error("A household ID is required.");
  }

  return collection(
    db,
    "households",
    householdId,
    "wishlistLists"
  );
}

// ========================================
// SUBSCRIPTIONS
// ========================================

export function subscribeToWishlistItems(householdId, callback) {
  return onSnapshot(
    getWishlistItemsCollection(householdId),
    (snapshot) => {
      const items = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data(),
      }));

      callback(items);
    }
  );
}

export function subscribeToWishlistLists(householdId, callback) {
  return onSnapshot(
    getWishlistListsCollection(householdId),
    (snapshot) => {
      const lists = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data(),
      }));

      lists.sort((a, b) =>
        (a.name || "").localeCompare(b.name || "")
      );

      callback(lists);
    }
  );
}

// ========================================
// WISHLIST LISTS
// ========================================

export async function addWishlistList(householdId, name) {
  const trimmedName = name?.trim();

  if (!trimmedName) {
    throw new Error("A list name is required.");
  }

  const listRef = await addDoc(
    getWishlistListsCollection(householdId),
    {
      name: trimmedName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }
  );

  return listRef.id;
}

export async function updateWishlistList(
  householdId,
  listId,
  listData
) {
  const name = listData.name?.trim();

  if (!name) {
    throw new Error("A list name is required.");
  }

  await updateDoc(
    doc(
      db,
      "households",
      householdId,
      "wishlistLists",
      listId
    ),
    {
      name,
      updatedAt: serverTimestamp(),
    }
  );
}

export async function deleteWishlistList(householdId, listId) {
  const itemsQuery = query(
    getWishlistItemsCollection(householdId),
    where("listIds", "array-contains", listId)
  );

  const snapshot = await getDocs(itemsQuery);

  // Remove the list from its items without deleting those items.
  for (let start = 0; start < snapshot.docs.length; start += 450) {
    const batch = writeBatch(db);
    const chunk = snapshot.docs.slice(start, start + 450);

    chunk.forEach((itemDocument) => {
      batch.update(itemDocument.ref, {
        listIds: arrayRemove(listId),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  }

  await deleteDoc(
    doc(
      db,
      "households",
      householdId,
      "wishlistLists",
      listId
    )
  );
}

// ========================================
// WISHLIST ITEMS
// ========================================

export async function addWishlistItem(householdId, itemData) {
  const title = itemData.title?.trim();

  if (!title) {
    throw new Error("An item name is required.");
  }

  const listIds = Array.isArray(itemData.listIds)
    ? [...new Set(itemData.listIds.filter(Boolean))]
    : [];

  const newItem = {
    title,
    category: itemData.category?.trim() || "Other",
    description: itemData.description?.trim() || "",
    price:
      itemData.price !== "" &&
      itemData.price !== null &&
      itemData.price !== undefined
        ? Number(itemData.price)
        : null,
    store: itemData.store?.trim() || "",
    productUrl: itemData.productUrl?.trim() || "",
    imageUrl: itemData.imageUrl?.trim() || "",
    wantedFor: itemData.wantedFor || "Both",
    priority: itemData.priority || "Normal",
    status: itemData.status === "purchased"
      ? "purchased"
      : "active",
    listIds,
    notes: itemData.notes?.trim() || "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const itemRef = await addDoc(
    getWishlistItemsCollection(householdId),
    newItem
  );

  return itemRef.id;
}

export async function updateWishlistItem(
  householdId,
  itemId,
  itemData
) {
  const updatedItem = {
    ...itemData,
    updatedAt: serverTimestamp(),
  };

  if (typeof updatedItem.title === "string") {
    updatedItem.title = updatedItem.title.trim();
  }

  if (typeof updatedItem.category === "string") {
    updatedItem.category = updatedItem.category.trim() || "Other";
  }

  if (typeof updatedItem.description === "string") {
    updatedItem.description = updatedItem.description.trim();
  }

  if (typeof updatedItem.store === "string") {
    updatedItem.store = updatedItem.store.trim();
  }

  if (typeof updatedItem.productUrl === "string") {
    updatedItem.productUrl = updatedItem.productUrl.trim();
  }

  if (typeof updatedItem.imageUrl === "string") {
    updatedItem.imageUrl = updatedItem.imageUrl.trim();
  }

  if (typeof updatedItem.notes === "string") {
    updatedItem.notes = updatedItem.notes.trim();
  }

  if (Object.prototype.hasOwnProperty.call(itemData, "price")) {
    updatedItem.price =
      itemData.price === "" ||
      itemData.price === null ||
      itemData.price === undefined
        ? null
        : Number(itemData.price);
  }

  if (Array.isArray(itemData.listIds)) {
    updatedItem.listIds = [
      ...new Set(itemData.listIds.filter(Boolean)),
    ];
  }

  await updateDoc(
    doc(
      db,
      "households",
      householdId,
      "wishlistItems",
      itemId
    ),
    updatedItem
  );
}

export async function deleteWishlistItem(householdId, itemId) {
  await deleteDoc(
    doc(
      db,
      "households",
      householdId,
      "wishlistItems",
      itemId
    )
  );
}

export async function setWishlistItemPurchased(
  householdId,
  itemId,
  purchased
) {
  await updateDoc(
    doc(
      db,
      "households",
      householdId,
      "wishlistItems",
      itemId
    ),
    {
      status: purchased ? "purchased" : "active",
      updatedAt: serverTimestamp(),
    }
  );
}

// ========================================
// LEGACY BOOK WISHLIST MIGRATION
// ========================================

export async function migrateLegacyBookWishlist(householdId) {
  if (!householdId) {
    throw new Error("A household ID is required.");
  }

  const legacyCollection = collection(
    db,
    "households",
    householdId,
    "collections"
  );

  const legacyQuery = query(
    legacyCollection,
    where("category", "==", "books"),
    where("status", "==", "wishlist")
  );

  const snapshot = await getDocs(legacyQuery);

  const itemsToMigrate = snapshot.docs.filter(
    (document) => !document.data().migratedToWishlist
  );

  if (itemsToMigrate.length === 0) {
    return 0;
  }

  const wishlistItemsCollection =
    getWishlistItemsCollection(householdId);

  let migratedCount = 0;

  // Each migrated book requires two writes:
  // one new wishlist item and one marker on the old record.
  for (
    let start = 0;
    start < itemsToMigrate.length;
    start += 200
  ) {
    const batch = writeBatch(db);
    const chunk = itemsToMigrate.slice(start, start + 200);

    chunk.forEach((legacyDocument) => {
      const legacyData = legacyDocument.data();
      const newItemRef = doc(wishlistItemsCollection);

      batch.set(newItemRef, {
        title: legacyData.title || "",
        category: "Books",
        description: "",
        price: null,
        store: "",
        productUrl: "",
        imageUrl: legacyData.coverImageUrl || "",
        wantedFor: legacyData.wantedFor || "Both",
        priority: "Normal",
        status: "active",
        listIds: [],
        notes: legacyData.notes || "",

        // Preserve book-specific information for the new page.
        creator: legacyData.creator || "",
        format: legacyData.format || "",
        genre: legacyData.genre || "",
        releaseYear: legacyData.releaseYear || "",
        legacyBookData: legacyData,
        legacyCollectionItemId: legacyDocument.id,

        createdAt: legacyData.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(legacyDocument.ref, {
        migratedToWishlist: true,
        migratedWishlistItemId: newItemRef.id,
        migratedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    migratedCount += chunk.length;
  }

  return migratedCount;
}
