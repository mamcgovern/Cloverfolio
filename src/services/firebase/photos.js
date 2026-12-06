
import {
    setDoc,
    collection,
    deleteDoc,
    doc,
    onSnapshot,
    serverTimestamp,
} from "firebase/firestore";

import {
    deleteObject,
    getDownloadURL,
    ref,
    uploadBytes,
} from "firebase/storage";

import { auth, db, storage } from "./firebase";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
];

function getPhotosCollection(householdId) {
    return collection(
        db,
        "households",
        householdId,
        "photos"
    );
}

function getPhotoStorageRef(householdId, photoId) {
    return ref(
        storage,
        `households/${householdId}/photos/${photoId}`
    );
}

function validatePhoto(file) {
    if (!file) {
        throw new Error("Please select a photo.");
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
        throw new Error("Please upload a JPEG, PNG, or WebP image.");
    }

    if (file.size > MAX_FILE_SIZE) {
        throw new Error("Photos must be smaller than 10 MB.");
    }
}

export function subscribeToPhotos(householdId, callback) {
    return onSnapshot(
        getPhotosCollection(householdId),
        (snapshot) => {
            const photos = snapshot.docs.map((photoDoc) => ({
                id: photoDoc.id,
                ...photoDoc.data(),
            }));

            photos.sort((a, b) => {
                const dateA = a.createdAt?.toMillis?.() || 0;
                const dateB = b.createdAt?.toMillis?.() || 0;

                return dateB - dateA;
            });

            callback(photos);
        }
    );
}

export async function uploadPhoto(householdId, file) {
    validatePhoto(file);

    const user = auth.currentUser;

    if (!user) {
        throw new Error("You must be signed in to upload photos.");
    }

    const photoDoc = doc(getPhotosCollection(householdId));
    const storageRef = getPhotoStorageRef(
        householdId,
        photoDoc.id
    );

    try {
        await uploadBytes(storageRef, file, {
            contentType: file.type,
        });

        const downloadURL = await getDownloadURL(storageRef);

        await setDoc(photoDoc, {
            storagePath: storageRef.fullPath,
            downloadURL,
            fileName: file.name,
            contentType: file.type,
            size: file.size,
            uploadedBy: user.uid,
            createdAt: serverTimestamp(),
        });

        return photoDoc.id;
    } catch (error) {
        try {
            await deleteObject(storageRef);
        } catch {
            // The file may not have uploaded successfully.
        }

        throw error;
    }
}

export async function deletePhoto(householdId, photo) {
    if (!photo?.id || !photo?.storagePath) {
        throw new Error("This photo could not be found.");
    }

    const storageRef = ref(storage, photo.storagePath);

    await deleteObject(storageRef);

    await deleteDoc(
        doc(
            db,
            "households",
            householdId,
            "photos",
            photo.id
        )
    );
}