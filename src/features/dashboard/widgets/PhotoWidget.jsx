
import { useEffect, useRef, useState } from "react";
import {
  ImagePlus,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from "lucide-react";

import {
  subscribeToPhotos,
  uploadPhoto,
  deletePhoto,
} from "../../../services/firebase/photos";

function PhotoWidget({ householdId }) {
  const [photos, setPhotos] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!householdId) return;

    return subscribeToPhotos(householdId, (updatedPhotos) => {
      setPhotos(updatedPhotos);
      setActiveIndex((current) =>
        updatedPhotos.length
          ? current % updatedPhotos.length
          : 0
      );
    });
  }, [householdId]);

  useEffect(() => {
    if (photos.length <= 1) return;

    const interval = setInterval(() => {
      setActiveIndex((current) =>
        (current + 1) % photos.length
      );
    }, 10000);

    return () => clearInterval(interval);
  }, [photos.length]);

  const activePhoto = photos[activeIndex];

  function showPrevious() {
    setActiveIndex((current) =>
      current === 0 ? photos.length - 1 : current - 1
    );
  }

  function showNext() {
    setActiveIndex((current) =>
      (current + 1) % photos.length
    );
  }

  async function handleUpload(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setUploading(true);
    setError("");

    try {
      await uploadPhoto(householdId, file);
    } catch (uploadError) {
      setError(uploadError.message || "Unable to upload photo.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function handleDelete() {
    if (!activePhoto) return;

    const confirmed = window.confirm(
      "Delete this photo from your shared collection?"
    );

    if (!confirmed) return;

    setError("");

    try {
      await deletePhoto(householdId, activePhoto);
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete photo.");
    }
  }

  return (
    <section className="photo-widget">
      <div className="photo-widget-header">
        <h3>Our Photos</h3>

        <button
          type="button"
          className="photo-widget-upload"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          <ImagePlus size={16} />
          {uploading ? "Uploading..." : "Add photo"}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleUpload}
          hidden
        />
      </div>

      <div className="photo-widget-display">
        {activePhoto ? (
          <>
            <img
              src={activePhoto.downloadURL}
              alt={activePhoto.fileName || "Shared household photo"}
            />

            {photos.length > 1 && (
              <div className="photo-widget-navigation">
                <button
                  type="button"
                  onClick={showPrevious}
                  aria-label="Previous photo"
                >
                  <ChevronLeft size={20} />
                </button>

                <span>
                  {activeIndex + 1} / {photos.length}
                </span>

                <button
                  type="button"
                  onClick={showNext}
                  aria-label="Next photo"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            )}

            <button
              type="button"
              className="photo-widget-delete"
              onClick={handleDelete}
              aria-label="Delete photo"
              title="Delete photo"
            >
              <Trash2 size={16} />
            </button>
          </>
        ) : (
          <div className="photo-widget-empty">
            <ImagePlus size={32} />
            <p>Your shared photo collection starts here.</p>
            <span>Add a photo of the two of you, your pets, or a favorite memory.</span>
          </div>
        )}
      </div>

      {error && (
        <p className="photo-widget-error">{error}</p>
      )}
    </section>
  );
}

export default PhotoWidget;