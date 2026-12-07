
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Clapperboard,
  Disc3,
  Gamepad2,
  Plus,
  Search,
  X,
  Trash2,
  Pencil,
  SlidersHorizontal,
} from "lucide-react";

import {
  COLLECTION_CATEGORIES,
  COLLECTION_FORMATS,
  COLLECTION_STATUSES,
  COLLECTION_WISHLIST_FOR,
  subscribeToCollectionItems,
  addCollectionItem,
  updateCollectionItem,
  deleteCollectionItem,
} from "../../services/firebase/collections";

import "./collections.css";

const categoryIcons = {
  books: BookOpen,
  movies: Clapperboard,
  music: Disc3,
  games: Gamepad2,
};

const categorySingularNames = {
  books: "Book",
  movies: "Movie",
  music: "Album",
  games: "Game",
};

const READING_STATUS_OPTIONS = [
  { value: "", label: "Unread" },
  { value: "Currently Reading", label: "Currently Reading" },
  { value: "Read", label: "Read" },
];

const emptyForm = {
  title: "",
  creator: "",
  format: "",
  genre: "",
  platform: "",
  owner: "Both",
  status: COLLECTION_STATUSES.OWNED,
  wantedFor: "Both",
  releaseYear: "",
  externalRating: "",
  externalRatingSource: "",
  maddieRating: "",
  nickRating: "",
  notes: "",
  coverImageUrl: "",
};

const emptyFilters = {
  owner: "",
  format: "",
  genre: "",
  platform: "",
  sort: "title-asc",
};

// Ratings have always been entered on a 5-star scale.
// Return the saved value as-is so existing ratings are never changed.
function getFiveStarRating(item, field) {
  const value = item[field];

  if (value === null || value === undefined || value === "") {
    return null;
  }

  return Number(value);
}

function Rating({ label, value }) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const rating = Math.max(0, Math.min(5, Number(value)));

  return (
    <div className="collection-rating">
      <span>{label}</span>
      <strong
        className="collection-rating-stars"
        aria-label={`${rating} out of 5 stars`}
        title={`${rating} out of 5 stars`}
      >
        {Array.from({ length: 5 }, (_, index) => {
          const fill = Math.max(0, Math.min(1, rating - index));

          return (
            <span
              key={index}
              style={{
                position: "relative",
                display: "inline-block",
                color: "#b8b8ae",
              }}
            >
              ☆
              {fill > 0 && (
                <span
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: `${fill * 100}%`,
                    overflow: "hidden",
                    whiteSpace: "nowrap",
                    color: "#394b38",
                  }}
                >
                  ★
                </span>
              )}
            </span>
          );
        })}
      </strong>
    </div>
  );
}

export default function Collections({ householdId }) {
  const [activeCategory, setActiveCategory] = useState("books");
  const [activeBookView, setActiveBookView] = useState(
    COLLECTION_STATUSES.OWNED
  );
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingItemId, setEditingItemId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!householdId) return;

    setLoading(true);

    const unsubscribe = subscribeToCollectionItems(
      householdId,
      activeCategory,
      (newItems) => {
        setItems(newItems);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [householdId, activeCategory]);

  const availableGenres = useMemo(() => {
    return [
      ...new Set(
        items
          .map((item) => item.genre?.trim())
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b));
  }, [items]);

  const availablePlatforms = useMemo(() => {
    return [
      ...new Set(
        items
          .map((item) => item.platform?.trim())
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();

    let results = items.filter((item) => {
      const matchesSearch =
        !term ||
        [
          item.title,
          item.creator,
          item.genre,
          item.format,
          item.platform,
          item.notes,
          item.externalRatingSource,
          item.releaseYear?.toString(),
        ]
          .filter(Boolean)
          .some((value) =>
            value.toString().toLowerCase().includes(term)
          );

      const matchesOwner =
        activeCategory === "books" &&
          activeBookView === COLLECTION_STATUSES.WISHLIST
          ? !filters.owner ||
          (item.wantedFor || "Both") === filters.owner
          : !filters.owner ||
          (item.owner || "Both") === filters.owner;

      const matchesBookView =
        activeCategory !== "books" ||
        (item.status || COLLECTION_STATUSES.OWNED) === activeBookView;

      const matchesFormat =
        !filters.format || item.format === filters.format;

      const matchesGenre =
        !filters.genre || item.genre === filters.genre;

      const matchesPlatform =
        !filters.platform || item.platform === filters.platform;

      return (
        matchesSearch &&
        matchesBookView &&
        matchesOwner &&
        matchesFormat &&
        matchesGenre &&
        matchesPlatform
      );
    });

    results = [...results];

    switch (filters.sort) {
      case "title-desc":
        results.sort((a, b) =>
          (b.title || "").localeCompare(a.title || "")
        );
        break;

      case "year-newest":
        results.sort(
          (a, b) =>
            (Number(b.releaseYear) || 0) -
            (Number(a.releaseYear) || 0)
        );
        break;

      case "year-oldest":
        results.sort(
          (a, b) =>
            (Number(a.releaseYear) || 0) -
            (Number(b.releaseYear) || 0)
        );
        break;

      case "rating-highest":
        results.sort(
          (a, b) =>
            (getFiveStarRating(b, "externalRating") || 0) -
            (getFiveStarRating(a, "externalRating") || 0)
        );
        break;

      case "rating-lowest":
        results.sort(
          (a, b) =>
            (getFiveStarRating(a, "externalRating") || 0) -
            (getFiveStarRating(b, "externalRating") || 0)
        );
        break;

      default:
        results.sort((a, b) =>
          (a.title || "").localeCompare(b.title || "")
        );
    }

    return results;
  }, [items, search, filters, activeCategory, activeBookView]);

  const activeCategoryInfo = COLLECTION_CATEGORIES.find(
    (category) => category.id === activeCategory
  );

  const ActiveIcon = categoryIcons[activeCategory];

  const hasActiveFilters =
    search.trim() !== "" ||
    filters.owner !== "" ||
    filters.format !== "" ||
    filters.genre !== "" ||
    filters.platform !== "";

  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function updateFilter(field, value) {
    setFilters((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function clearFilters() {
    setSearch("");
    setFilters(emptyFilters);
  }

  function openForm() {
    setForm({
      ...emptyForm,
      status:
        activeCategory === "books"
          ? activeBookView
          : COLLECTION_STATUSES.OWNED,
    });
    setEditingItemId(null);
    setError("");
    setShowForm(true);
  }

  function openEditForm(item) {
    setForm({
      title: item.title || "",
      creator: item.creator || "",
      format: item.format || "",
      genre: item.genre || "",
      platform: item.platform || "",
      owner: item.owner || "Both",
      status: item.status || COLLECTION_STATUSES.OWNED,
      wantedFor: item.wantedFor || "Both",
      releaseYear: item.releaseYear ?? "",
      externalRating: getFiveStarRating(item, "externalRating") ?? "",
      externalRatingSource: item.externalRatingSource || "",
      maddieRating: getFiveStarRating(item, "maddieRating") ?? "",
      nickRating: getFiveStarRating(item, "nickRating") ?? "",
      notes: item.notes || "",
      coverImageUrl: item.coverImageUrl || "",
    });

    setEditingItemId(item.id);
    setError("");
    setShowForm(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.title.trim() || !form.format) {
      setError("Please enter a title and select a format.");
      return;
    }

    setSaving(true);

    try {
      const itemData = {
        ...form,
        category: activeCategory,
        releaseYear: form.releaseYear
          ? Number(form.releaseYear)
          : "",
        externalRating:
          form.externalRating !== ""
            ? Number(form.externalRating)
            : null,
        maddieRating:
          form.maddieRating !== ""
            ? Number(form.maddieRating)
            : null,
        nickRating:
          form.nickRating !== ""
            ? Number(form.nickRating)
            : null,
        ratingScale: 5,
      };

      if (editingItemId) {
        await updateCollectionItem(
          householdId,
          editingItemId,
          itemData
        );
      } else {
        await addCollectionItem(householdId, itemData);
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingItemId(null);
    } catch (err) {
      console.error("Could not save collection item:", err);
      setError("We couldn't save that item. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReadingStatusChange(item, field, value) {
    setError("");

    try {
      await updateCollectionItem(householdId, item.id, {
        [field]: value,
      });
    } catch (err) {
      console.error("Could not update reading status:", err);
      setError("We couldn't update the reading status. Please try again.");
    }
  }

  async function handleMoveToBooks(item) {
    try {
      const { id, ...itemData } = item;

      await updateCollectionItem(householdId, id, {
        ...itemData,
        status: COLLECTION_STATUSES.OWNED,
        owner: item.wantedFor || "Both",
        maddieReadingStatus: "",
        nickReadingStatus: "",
      });
    } catch (err) {
      console.error("Could not move wishlist book:", err);
      setError("We couldn't move that book into My Books. Please try again.");
    }
  }

  async function handleDelete(itemId) {
    const confirmed = window.confirm(
      "Are you sure you want to remove this item?"
    );

    if (!confirmed) return;

    try {
      await deleteCollectionItem(householdId, itemId);
    } catch (err) {
      console.error("Could not delete collection item:", err);
      setError("We couldn't delete that item. Please try again.");
    }
  }

  function closeForm() {
    setShowForm(false);
    setForm(emptyForm);
    setEditingItemId(null);
    setError("");
  }

  return (
    <div className="collections-page">
      <div className="collections-heading">
        <div>
          <span className="section-eyebrow">OUR LITTLE LIBRARY</span>
          <h1>Collections</h1>
          <p>Everything we own and everything we want to read.</p>
        </div>

        <button className="add-collection-button" onClick={openForm}>
          <Plus size={17} />
          Add item
        </button>
      </div>

      <div className="collection-category-tabs">
        {COLLECTION_CATEGORIES.map((category) => {
          const Icon = categoryIcons[category.id];

          return (
            <button
              key={category.id}
              className={
                activeCategory === category.id ? "active" : ""
              }
              onClick={() => {
                setActiveCategory(category.id);
                setSearch("");
                setFilters(emptyFilters);
                setShowFilters(false);
              }}
            >
              <Icon size={18} />
              {category.name}
            </button>
          );
        })}
      </div>

      {activeCategory === "books" && (
        <div className="collection-book-tabs">
          <button
            className={
              activeBookView === COLLECTION_STATUSES.OWNED
                ? "active"
                : ""
            }
            onClick={() => {
              setActiveBookView(COLLECTION_STATUSES.OWNED);
              setSearch("");
              setFilters(emptyFilters);
              setShowFilters(false);
            }}
          >
            My Books
          </button>

          <button
            className={
              activeBookView === COLLECTION_STATUSES.WISHLIST
                ? "active"
                : ""
            }
            onClick={() => {
              setActiveBookView(COLLECTION_STATUSES.WISHLIST);
              setSearch("");
              setFilters(emptyFilters);
              setShowFilters(false);
            }}
          >
            Wishlist
          </button>
        </div>
      )}

      <div className="collection-toolbar">
        <div className="collection-count">
          <ActiveIcon size={20} />
          <div>
            <strong>{filteredItems.length}</strong>
            <span>
              {filteredItems.length === 1 ? "item" : "items"}
              {hasActiveFilters
                ? ` found out of ${items.filter(
                  (item) =>
                    activeCategory !== "books" ||
                    (item.status || COLLECTION_STATUSES.OWNED) ===
                    activeBookView
                ).length
                }`
                : activeCategory === "books"
                  ? activeBookView === COLLECTION_STATUSES.WISHLIST
                    ? " on your wishlist"
                    : " in My Books"
                  : ` in ${activeCategoryInfo?.name}`}
            </span>
          </div>
        </div>

        <div className="collection-toolbar-actions">
          <div className="collection-search">
            <Search size={17} />
            <input
              type="search"
              placeholder={`Search ${activeCategory === "books" &&
                  activeBookView === COLLECTION_STATUSES.WISHLIST
                  ? "wishlist"
                  : activeCategoryInfo?.name.toLowerCase()
                }...`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            {search && (
              <button
                className="collection-search-clear"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <button
            className={`collection-filter-toggle ${showFilters ? "active" : ""
              }`}
            onClick={() => setShowFilters((current) => !current)}
          >
            <SlidersHorizontal size={16} />
            Filters
            {(filters.owner ||
              filters.format ||
              filters.genre ||
              filters.platform) && (
                <span className="filter-indicator" />
              )}
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="collection-filter-panel">
          <div className="collection-filter-heading">
            <div>
              <strong>Refine your collection</strong>
              <span>Choose one or more filters to narrow things down.</span>
            </div>

            {hasActiveFilters && (
              <button
                className="clear-filters-button"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="collection-filter-grid">
            <label>
              {activeCategory === "books" &&
                activeBookView === COLLECTION_STATUSES.WISHLIST
                ? "For"
                : "Owner"}
              <select
                value={filters.owner}
                onChange={(event) =>
                  updateFilter("owner", event.target.value)
                }
              >
                <option value="">Everyone</option>
                <option value="Both">Both</option>
                <option value="Maddie">Maddie</option>
                <option value="Nick">Nick</option>
              </select>
            </label>

            <label>
              Format
              <select
                value={filters.format}
                onChange={(event) =>
                  updateFilter("format", event.target.value)
                }
              >
                <option value="">All formats</option>
                {COLLECTION_FORMATS[activeCategory].map((format) => (
                  <option key={format} value={format}>
                    {format}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Genre
              <select
                value={filters.genre}
                onChange={(event) =>
                  updateFilter("genre", event.target.value)
                }
              >
                <option value="">All genres</option>
                {availableGenres.map((genre) => (
                  <option key={genre} value={genre}>
                    {genre}
                  </option>
                ))}
              </select>
            </label>

            {activeCategory === "games" && (
              <label>
                Platform
                <select
                  value={filters.platform}
                  onChange={(event) =>
                    updateFilter("platform", event.target.value)
                  }
                >
                  <option value="">All platforms</option>
                  {availablePlatforms.map((platform) => (
                    <option key={platform} value={platform}>
                      {platform}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label>
              Sort by
              <select
                value={filters.sort}
                onChange={(event) =>
                  updateFilter("sort", event.target.value)
                }
              >
                <option value="title-asc">Title (A–Z)</option>
                <option value="title-desc">Title (Z–A)</option>
                <option value="year-newest">Release year (newest)</option>
                <option value="year-oldest">Release year (oldest)</option>
                <option value="rating-highest">
                  Internet rating (highest)
                </option>
                <option value="rating-lowest">
                  Internet rating (lowest)
                </option>
              </select>
            </label>
          </div>

          {hasActiveFilters && (
            <div className="collection-active-filters">
              <span>Showing filtered results</span>
              <button onClick={clearFilters}>Reset all</button>
            </div>
          )}
        </div>
      )}

      {error && !showForm && (
        <p className="collection-error">{error}</p>
      )}

      {loading ? (
        <div className="collection-empty">
          <p>Gathering your collection...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="collection-empty">
          <ActiveIcon size={34} />

          <h3>
            {items.length > 0
              ? "No matching items"
              : activeCategory === "books" &&
                activeBookView === COLLECTION_STATUSES.WISHLIST
                ? "Your wishlist is waiting."
                : `Your ${activeCategoryInfo?.name.toLowerCase()} collection is waiting.`}
          </h3>

          <p>
            {items.length > 0
              ? "Try changing your search or filters."
              : activeCategory === "books" &&
                activeBookView === COLLECTION_STATUSES.WISHLIST
                ? "Save books you would love to read someday."
                : "Add your first item to get things started."}
          </p>

          {items.length === 0 ? (
            <button onClick={openForm}>
              <Plus size={16} />
              {activeCategory === "books" &&
                activeBookView === COLLECTION_STATUSES.WISHLIST
                ? "Add your first wishlist book"
                : "Add your first item"}
            </button>
          ) : (
            <button onClick={clearFilters}>Clear filters</button>
          )}
        </div>
      ) : (
        <div className="collection-grid">
          {filteredItems.map((item) => (
            <article className="collection-item-card" key={item.id}>
              {item.coverImageUrl ? (
                <img
                  className="collection-cover"
                  src={item.coverImageUrl}
                  alt={`${item.title} cover`}
                />
              ) : (
                <div className="collection-cover-placeholder">
                  <ActiveIcon size={34} />
                </div>
              )}

              <div className="collection-item-content">
                <div className="collection-item-topline">
                  <span className="collection-format">
                    {item.format}
                  </span>

                  {activeCategory === "books" &&
                    activeBookView === COLLECTION_STATUSES.WISHLIST && (
                      <span className="collection-wishlist-tag">
                        For {item.wantedFor || "Both"}
                      </span>
                    )}

                  <div className="collection-item-actions">
                    <button
                      className="collection-edit-button"
                      aria-label={`Edit ${item.title}`}
                      onClick={() => openEditForm(item)}
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      className="collection-delete-button"
                      aria-label={`Delete ${item.title}`}
                      onClick={() => handleDelete(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <h3>{item.title}</h3>

                {item.creator && (
                  <p className="collection-creator">
                    {item.creator}
                  </p>
                )}

                <div className="collection-item-details">
                  {item.genre && <span>{item.genre}</span>}
                  {item.platform && <span>{item.platform}</span>}
                  {item.releaseYear && (
                    <span>{item.releaseYear}</span>
                  )}
                </div>

                {activeCategory === "books" &&
                  activeBookView === COLLECTION_STATUSES.WISHLIST ? (
                  <button
                    className="collection-move-button"
                    onClick={() => handleMoveToBooks(item)}
                  >
                    Move to My Books
                  </button>
                ) : (
                  <>
                    <div className="collection-owner">
                      Owned by {item.owner || "Both"}
                    </div>

                    {activeCategory === "books" && (
                      <div className="collection-reading-statuses">
                        <label className="collection-reading-status">
                          <span>Maddie</span>
                          <select
                            value={item.maddieReadingStatus || ""}
                            onChange={(event) =>
                              handleReadingStatusChange(
                                item,
                                "maddieReadingStatus",
                                event.target.value
                              )
                            }
                            aria-label={`Maddie's reading status for ${item.title}`}
                          >
                            {READING_STATUS_OPTIONS.map((option) => (
                              <option
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="collection-reading-status">
                          <span>Nick</span>
                          <select
                            value={item.nickReadingStatus || ""}
                            onChange={(event) =>
                              handleReadingStatusChange(
                                item,
                                "nickReadingStatus",
                                event.target.value
                              )
                            }
                            aria-label={`Nick's reading status for ${item.title}`}
                          >
                            {READING_STATUS_OPTIONS.map((option) => (
                              <option
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    )}

                    <div className="collection-ratings">
                      <Rating
                        label={item.externalRatingSource || "External"}
                        value={getFiveStarRating(item, "externalRating")}
                      />
                      <Rating
                        label="Maddie"
                        value={getFiveStarRating(item, "maddieRating")}
                      />
                      <Rating
                        label="Nick"
                        value={getFiveStarRating(item, "nickRating")}
                      />
                    </div>
                  </>
                )}

                {item.notes && (
                  <p className="collection-notes">{item.notes}</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {showForm && (
        <div className="collection-modal-backdrop">
          <div className="collection-modal">
            <div className="collection-modal-heading">
              <div>
                <span className="section-eyebrow">
                  {editingItemId
                    ? "UPDATE OUR COLLECTION"
                    : activeCategory === "books" &&
                      activeBookView === COLLECTION_STATUSES.WISHLIST
                      ? "ADD TO OUR WISHLIST"
                      : "ADD TO OUR COLLECTION"}
                </span>

                <h2>
                  {editingItemId
                    ? `Edit ${categorySingularNames[activeCategory]}`
                    : activeCategory === "books" &&
                      activeBookView === COLLECTION_STATUSES.WISHLIST
                      ? "Add a Book to the Wishlist"
                      : `New ${categorySingularNames[activeCategory]}`}
                </h2>
              </div>

              <button
                className="collection-modal-close"
                onClick={closeForm}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="collection-form-grid">
                <label className="full-width">
                  Title *
                  <input
                    value={form.title}
                    onChange={(e) =>
                      updateForm("title", e.target.value)
                    }
                    placeholder="What is it called?"
                    required
                  />
                </label>

                <label className="full-width">
                  {activeCategory === "books"
                    ? "Author"
                    : activeCategory === "movies"
                      ? "Director"
                      : activeCategory === "music"
                        ? "Artist"
                        : "Developer"}
                  <input
                    value={form.creator}
                    onChange={(e) =>
                      updateForm("creator", e.target.value)
                    }
                    placeholder="Creator"
                  />
                </label>

                <label>
                  Format *
                  <select
                    value={form.format}
                    onChange={(e) =>
                      updateForm("format", e.target.value)
                    }
                    required
                  >
                    <option value="">Choose format</option>
                    {COLLECTION_FORMATS[activeCategory].map(
                      (format) => (
                        <option key={format} value={format}>
                          {format}
                        </option>
                      )
                    )}
                  </select>
                </label>

                {activeCategory === "books" &&
                  form.status === COLLECTION_STATUSES.WISHLIST ? (
                  <label>
                    For
                    <select
                      value={form.wantedFor}
                      onChange={(e) =>
                        updateForm("wantedFor", e.target.value)
                      }
                    >
                      {COLLECTION_WISHLIST_FOR.map((person) => (
                        <option key={person} value={person}>
                          {person}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label>
                    Owner
                    <select
                      value={form.owner}
                      onChange={(e) =>
                        updateForm("owner", e.target.value)
                      }
                    >
                      <option>Both</option>
                      <option>Maddie</option>
                      <option>Nick</option>
                    </select>
                  </label>
                )}

                {activeCategory === "games" && (
                  <label className="full-width">
                    Platform
                    <input
                      value={form.platform}
                      onChange={(e) =>
                        updateForm("platform", e.target.value)
                      }
                      placeholder="e.g. Nintendo Switch, PC, PlayStation 5"
                    />
                  </label>
                )}

                <label>
                  Genre
                  <input
                    value={form.genre}
                    onChange={(e) =>
                      updateForm("genre", e.target.value)
                    }
                    placeholder="Genre"
                  />
                </label>

                <label>
                  Release year
                  <input
                    type="number"
                    min="1800"
                    max="2100"
                    value={form.releaseYear}
                    onChange={(e) =>
                      updateForm("releaseYear", e.target.value)
                    }
                    placeholder="Year"
                  />
                </label>

                {!(
                  activeCategory === "books" &&
                  form.status === COLLECTION_STATUSES.WISHLIST
                ) && (
                    <>
                      <div className="full-width collection-form-section">
                        <h3>Ratings</h3>
                        <p>
                          All ratings use a 5-star scale, including half
                          stars.
                        </p>
                      </div>

                      <label>
                        Internet rating
                        <input
                          type="number"
                          min="0"
                          max="5"
                          step="0.5"
                          value={form.externalRating}
                          onChange={(e) =>
                            updateForm("externalRating", e.target.value)
                          }
                          placeholder="e.g. 4.5 out of 5"
                        />
                      </label>

                      <label>
                        Rating source
                        <input
                          value={form.externalRatingSource}
                          onChange={(e) =>
                            updateForm(
                              "externalRatingSource",
                              e.target.value
                            )
                          }
                          placeholder="e.g. IMDb, Goodreads"
                        />
                      </label>

                      <label>
                        Maddie's rating
                        <input
                          type="number"
                          min="0"
                          max="5"
                          step="0.5"
                          value={form.maddieRating}
                          onChange={(e) =>
                            updateForm("maddieRating", e.target.value)
                          }
                          placeholder="Out of 5 stars"
                        />
                      </label>

                      <label>
                        Nick's rating
                        <input
                          type="number"
                          min="0"
                          max="5"
                          step="0.5"
                          value={form.nickRating}
                          onChange={(e) =>
                            updateForm("nickRating", e.target.value)
                          }
                          placeholder="Out of 5 stars"
                        />
                      </label>
                    </>
                  )}

                <label className="full-width">
                  Cover image URL
                  <input
                    type="url"
                    value={form.coverImageUrl}
                    onChange={(e) =>
                      updateForm("coverImageUrl", e.target.value)
                    }
                    placeholder="https://..."
                  />
                </label>

                <label className="full-width">
                  Notes
                  <textarea
                    value={form.notes}
                    onChange={(e) =>
                      updateForm("notes", e.target.value)
                    }
                    placeholder="Anything else you want to remember..."
                    rows="3"
                  />
                </label>
              </div>

              {error && <p className="collection-error">{error}</p>}

              <div className="collection-form-actions">
                <button
                  type="button"
                  className="collection-cancel-button"
                  onClick={closeForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="add-collection-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingItemId
                      ? "Save changes"
                      : activeCategory === "books" &&
                        activeBookView === COLLECTION_STATUSES.WISHLIST
                        ? "Add to wishlist"
                        : "Add to collection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
