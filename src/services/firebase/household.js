
import {
  collection,
  doc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";

import { db } from "./firebase";

export async function createHousehold(user, householdName) {
  if (!user) {
    throw new Error("You must be signed in to create a household.");
  }

  if (!householdName.trim()) {
    throw new Error("Please enter a household name.");
  }

  const householdRef = doc(collection(db, "households"));
  const memberRef = doc(
    db,
    "households",
    householdRef.id,
    "members",
    user.uid
  );
  const userRef = doc(db, "users", user.uid);

  const batch = writeBatch(db);

  batch.set(householdRef, {
    name: householdName.trim(),
    ownerId: user.uid,
    createdAt: serverTimestamp(),
  });

  batch.set(memberRef, {
    uid: user.uid,
    email: user.email,
    role: "owner",
    joinedAt: serverTimestamp(),
  });

  batch.set(userRef, {
    householdId: householdRef.id,
    email: user.email,
    displayName: user.displayName || "",
    updatedAt: serverTimestamp(),
  });

  await batch.commit();

  return householdRef.id;
}
