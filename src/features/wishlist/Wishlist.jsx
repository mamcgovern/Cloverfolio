
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  X,
  Trash2,
  Pencil,
  SlidersHorizontal,
  Heart,
  ShoppingBag,
  ExternalLink,
  Check,
  List,
  Gift,
  MoreHorizontal,
} from "lucide-react";

import {
  subscribeToWishlistItems,
  subscribeToWishlistLists,
  addWishlistItem,
  updateWishlistItem,
  deleteWishlistItem,
  setWishlistItemPurchased,
  addWishlistList,
  updateWishlistList,
  deleteWishlistList,
} from "../../services/firebase/wishlist";

import "./wishlist.css";

const emptyForm = {
  title: "",
  category: "",
  description: "",
  price: "",
  store: "",
  productUrl: "",
  imageUrl: "",
  wantedFor: "Both",
  priority: "Normal",
  status: "active",
  listIds: [],
  notes: "",
};

const emptyFilters = {
  category: "",
  wantedFor: "",
  priority: "",
  sort: "title-asc",
};

export default function Wishlist({ householdId }) {
  const [items, setItems] = useState([]);
  const [lists, setLists] = useState([]);

  const [activeListId, setActiveListId] = useState("all");
  const [activeView, setActiveView] = useState("active");

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [showFilters, setShowFilters] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingItemId, setEditingItemId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [showListForm, setShowListForm] = useState(false);
  const [editingListId, setEditingListId] = useState(null);
  const [listName, setListName] = useState("");
  const [savingList, setSavingList] = useState(false);
  const [listError, setListError] = useState("");

  const [showListMenu, setShowListMenu] = useState(false);

  // ========================================
  // SUBSCRIPTIONS
  // ========================================

  useEffect(() => {
    if (!householdId) return;

    setLoading(true);

    const unsubscribeItems = subscribeToWishlistItems(
      householdId,
      (newItems) => {
        setItems(newItems);
        setLoading(false);
      }
    );

    const unsubscribeLists = subscribeToWishlistLists(
      householdId,
      setLists
    );

    return () => {
      unsubscribeItems();
      unsubscribeLists();
    };
  }, [householdId]);

  // ========================================
  // DERIVED DATA
  // ========================================

  const availableCategories = useMemo(() => {
    return [
      ...new Set(
        items
          .map((item) => item.category?.trim())
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b));
  }, [items]);

  const activeList = lists.find(
    (list) => list.id === activeListId
  );

  const listItems = useMemo(() => {
    let results = items;

    if (activeListId !== "all") {
      results = results.filter((item) =>
        (item.listIds || []).includes(activeListId)
      );
    }

    if (activeView === "active") {
      results = results.filter(
        (item) => item.status !== "purchased"
      );
    } else if (activeView === "purchased") {
      results = results.filter(
        (item) => item.status === "purchased"
      );
    }

    return results;
  }, [items, activeListId, activeView]);

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();

    let results = listItems.filter((item) => {
      const matchesSearch =
        !term ||
        [
          item.title,
          item.category,
          item.description,
          item.store,
          item.notes,
          item.wantedFor,
          item.priority,
        ]
          .filter(Boolean)
          .some((value) =>
            value.toString().toLowerCase().includes(term)
          );

      const matchesCategory =
        !filters.category ||
        item.category === filters.category;

      const matchesWantedFor =
        !filters.wantedFor ||
        (item.wantedFor || "Both") === filters.wantedFor;

      const matchesPriority =
        !filters.priority ||
        (item.priority || "Normal") === filters.priority;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesWantedFor &&
        matchesPriority
      );
    });

    results = [...results];

    switch (filters.sort) {
      case "title-desc":
        results.sort((a, b) =>
          (b.title || "").localeCompare(a.title || "")
        );
        break;

      case "price-low":
        results.sort(
          (a, b) =>
            (Number(a.price) || 0) -
            (Number(b.price) || 0)
        );
        break;

      case "price-high":
        results.sort(
          (a, b) =>
            (Number(b.price) || 0) -
            (Number(a.price) || 0)
        );
        break;

      case "priority":
        results.sort((a, b) => {
          const priorityOrder = {
            High: 0,
            Normal: 1,
            Low: 2,
          };

          return (
            (priorityOrder[a.priority] ?? 1) -
            (priorityOrder[b.priority] ?? 1)
          );
        });
        break;

      case "recent":
        results.sort((a, b) => {
          const dateA = a.createdAt?.toDate?.()?.getTime() || 0;
          const dateB = b.createdAt?.toDate?.()?.getTime() || 0;
          return dateB - dateA;
        });
        break;

      default:
        results.sort((a, b) =>
          (a.title || "").localeCompare(b.title || "")
        );
    }

    return results;
  }, [listItems, search, filters]);

  const hasActiveFilters =
    search.trim() !== "" ||
    filters.category !== "" ||
    filters.wantedFor !== "" ||
    filters.priority !== "";

  const activeCount = items.filter(
    (item) => item.status !== "purchased"
  ).length;

  const purchasedCount = items.filter(
    (item) => item.status === "purchased"
  ).length;

  // ========================================
  // FORM HELPERS
  // ========================================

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
      listIds:
        activeListId !== "all"
          ? [activeListId]
          : [],
    });

    setEditingItemId(null);
    setError("");
    setShowForm(true);
  }

  function openEditForm(item) {
    setForm({
      title: item.title || "",
      category: item.category || "",
      description: item.description || "",
      price: item.price ?? "",
      store: item.store || "",
      productUrl: item.productUrl || "",
      imageUrl: item.imageUrl || "",
      wantedFor: item.wantedFor || "Both",
      priority: item.priority || "Normal",
      status: item.status || "active",
      listIds: item.listIds || [],
      notes: item.notes || "",
    });

    setEditingItemId(item.id);
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setForm(emptyForm);
    setEditingItemId(null);
    setError("");
  }

  function toggleFormList(listId) {
    setForm((current) => {
      const currentListIds = current.listIds || [];

      return {
        ...current,
        listIds: currentListIds.includes(listId)
          ? currentListIds.filter((id) => id !== listId)
          : [...currentListIds, listId],
      };
    });
  }

  // ========================================
  // ITEM ACTIONS
  // ========================================

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.title.trim()) {
      setError("Please enter an item name.");
      return;
    }

    setSaving(true);

    try {
      const itemData = {
        ...form,
        title: form.title.trim(),
        price:
          form.price !== ""
            ? Number(form.price)
            : null,
        listIds: form.listIds || [],
      };

      if (editingItemId) {
        await updateWishlistItem(
          householdId,
          editingItemId,
          itemData
        );
      } else {
        await addWishlistItem(householdId, itemData);
      }

      closeForm();
    } catch (err) {
      console.error("Could not save wishlist item:", err);
      setError("We couldn't save that item. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePurchased(item) {
    try {
      await setWishlistItemPurchased(
        householdId,
        item.id,
        item.status !== "purchased"
      );
    } catch (err) {
      console.error("Could not update wishlist item:", err);
      setError("We couldn't update that item. Please try again.");
    }
  }

  async function handleDelete(itemId) {
    const confirmed = window.confirm(
      "Are you sure you want to remove this item?"
    );

    if (!confirmed) return;

    try {
      await deleteWishlistItem(householdId, itemId);
    } catch (err) {
      console.error("Could not delete wishlist item:", err);
      setError("We couldn't delete that item. Please try again.");
    }
  }

  // ========================================
  // LIST ACTIONS
  // ========================================

  function openListForm(list = null) {
    setEditingListId(list?.id || null);
    setListName(list?.name || "");
    setListError("");
    setShowListForm(true);
    setShowListMenu(false);
  }

  function closeListForm() {
    setShowListForm(false);
    setEditingListId(null);
    setListName("");
    setListError("");
  }

  async function handleListSubmit(event) {
    event.preventDefault();
    setListError("");

    if (!listName.trim()) {
      setListError("Please enter a list name.");
      return;
    }

    setSavingList(true);

    try {
      if (editingListId) {
        await updateWishlistList(
          householdId,
          editingListId,
          { name: listName }
        );
      } else {
        const newListId = await addWishlistList(
          householdId,
          listName
        );

        setActiveListId(newListId);
        setActiveView("active");
      }

      closeListForm();
    } catch (err) {
      console.error("Could not save wishlist list:", err);
      setListError("We couldn't save that list. Please try again.");
    } finally {
      setSavingList(false);
    }
  }

  async function handleDeleteList() {
    if (!activeList) return;

    const confirmed = window.confirm(
      `Delete "${activeList.name}"? Items in this list will remain in your wishlist, but will no longer belong to this list.`
    );

    if (!confirmed) return;

    try {
      await deleteWishlistList(householdId, activeList.id);
      setActiveListId("all");
      setShowListMenu(false);
    } catch (err) {
      console.error("Could not delete wishlist list:", err);
      setError("We couldn't delete that list. Please try again.");
    }
  }

  // ========================================
  // PAGE CONTENT
  // ========================================

  return (
    <div className="wishlist-page">
      <div className="wishlist-heading">
        <div>
          <span className="section-eyebrow">THINGS TO LOOK FORWARD TO</span>
          <h1>Wishlist</h1>
          <p>Little things we'd love to have someday.</p>
        </div>

        <button
          className="wishlist-add-button"
          onClick={openForm}
        >
          <Plus size={17} />
          Add item
        </button>
      </div>

      {/* LIST NAVIGATION */}

      <div className="wishlist-list-navigation">
        <div className="wishlist-list-tabs">
          <button
            className={activeListId === "all" ? "active" : ""}
            onClick={() => {
              setActiveListId("all");
              setShowListMenu(false);
            }}
          >
            <List size={17} />
            All Items
          </button>

          {lists.map((list) => (
            <button
              key={list.id}
              className={
                activeListId === list.id ? "active" : ""
              }
              onClick={() => {
                setActiveListId(list.id);
                setShowListMenu(false);
              }}
            >
              <Gift size={16} />
              {list.name}
            </button>
          ))}

          <button
            className="wishlist-new-list-button"
            onClick={() => openListForm()}
          >
            <Plus size={16} />
            New list
          </button>
        </div>

        {activeList && (
          <div className="wishlist-list-actions">
            <button
              className="wishlist-list-menu-button"
              onClick={() =>
                setShowListMenu((current) => !current)
              }
              aria-label="List options"
            >
              <MoreHorizontal size={19} />
            </button>

            {showListMenu && (
              <div className="wishlist-list-menu">
                <button
                  onClick={() => openListForm(activeList)}
                >
                  <Pencil size={15} />
                  Rename list
                </button>

                <button
                  className="delete"
                  onClick={handleDeleteList}
                >
                  <Trash2 size={15} />
                  Delete list
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ACTIVE / PURCHASED TABS */}

      <div className="wishlist-status-tabs">
        <button
          className={activeView === "active" ? "active" : ""}
          onClick={() => setActiveView("active")}
        >
          <Heart size={16} />
          Wanted
          <span>{activeCount}</span>
        </button>

        <button
          className={activeView === "purchased" ? "active" : ""}
          onClick={() => setActiveView("purchased")}
        >
          <ShoppingBag size={16} />
          Purchased
          <span>{purchasedCount}</span>
        </button>
      </div>

      {/* TOOLBAR */}

      <div className="wishlist-toolbar">
        <div className="wishlist-count">
          <Heart size={20} />
          <div>
            <strong>{filteredItems.length}</strong>
            <span>
              {filteredItems.length === 1 ? "item" : "items"}
              {hasActiveFilters ? " found" : ""}
              {activeList
                ? ` in ${activeList.name}`
                : activeView === "purchased"
                  ? " purchased"
                  : " on your wishlist"}
            </span>
          </div>
        </div>

        <div className="wishlist-toolbar-actions">
          <div className="wishlist-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search wishlist..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            {search && (
              <button
                className="wishlist-search-clear"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <button
            className={`wishlist-filter-toggle ${
              showFilters ? "active" : ""
            }`}
            onClick={() =>
              setShowFilters((current) => !current)
            }
          >
            <SlidersHorizontal size={16} />
            Filters
            {(filters.category ||
              filters.wantedFor ||
              filters.priority) && (
              <span className="wishlist-filter-indicator" />
            )}
          </button>
        </div>
      </div>

      {/* FILTERS */}

      {showFilters && (
        <div className="wishlist-filter-panel">
          <div className="wishlist-filter-heading">
            <div>
              <strong>Refine your wishlist</strong>
              <span>
                Choose one or more filters to narrow things down.
              </span>
            </div>

            {hasActiveFilters && (
              <button
                className="wishlist-clear-filters"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="wishlist-filter-grid">
            <label>
              Category
              <select
                value={filters.category}
                onChange={(event) =>
                  updateFilter("category", event.target.value)
                }
              >
                <option value="">All categories</option>
                {availableCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <label>
              For
              <select
                value={filters.wantedFor}
                onChange={(event) =>
                  updateFilter("wantedFor", event.target.value)
                }
              >
                <option value="">Everyone</option>
                <option value="Both">Both</option>
                <option value="Maddie">Maddie</option>
                <option value="Nick">Nick</option>
              </select>
            </label>

            <label>
              Priority
              <select
                value={filters.priority}
                onChange={(event) =>
                  updateFilter("priority", event.target.value)
                }
              >
                <option value="">All priorities</option>
                <option value="High">High</option>
                <option value="Normal">Normal</option>
                <option value="Low">Low</option>
              </select>
            </label>

            <label>
              Sort by
              <select
                value={filters.sort}
                onChange={(event) =>
                  updateFilter("sort", event.target.value)
                }
              >
                <option value="title-asc">Name (A–Z)</option>
                <option value="title-desc">Name (Z–A)</option>
                <option value="price-low">Price (lowest)</option>
                <option value="price-high">Price (highest)</option>
                <option value="priority">Priority</option>
                <option value="recent">Recently added</option>
              </select>
            </label>
          </div>

          {hasActiveFilters && (
            <div className="wishlist-active-filters">
              <span>Showing filtered results</span>
              <button onClick={clearFilters}>Reset all</button>
            </div>
          )}
        </div>
      )}

      {error && !showForm && (
        <p className="wishlist-error">{error}</p>
      )}

      {/* ITEMS */}

      {loading ? (
        <div className="wishlist-empty">
          <p>Gathering your wishlist...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="wishlist-empty">
          <Heart size={35} />

          <h3>
            {listItems.length > 0
              ? "No matching items"
              : activeView === "purchased"
                ? "Nothing purchased just yet."
                : activeList
                  ? `Your ${activeList.name} list is waiting.`
                  : "Your wishlist is waiting."}
          </h3>

          <p>
            {listItems.length > 0
              ? "Try changing your search or filters."
              : activeView === "purchased"
                ? "Items you mark as purchased will show up here."
                : "Save the things you'd love to have someday."}
          </p>

          {listItems.length > 0 ? (
            <button onClick={clearFilters}>
              Clear filters
            </button>
          ) : activeView === "active" ? (
            <button onClick={openForm}>
              <Plus size={16} />
              Add your first item
            </button>
          ) : null}
        </div>
      ) : (
        <div className="wishlist-grid">
          {filteredItems.map((item) => (
            <article
              className={`wishlist-item-card ${
                item.status === "purchased" ? "purchased" : ""
              }`}
              key={item.id}
            >
              {item.imageUrl ? (
                <img
                  className="wishlist-item-image"
                  src={item.imageUrl}
                  alt={item.title}
                />
              ) : (
                <div className="wishlist-item-image-placeholder">
                  <Gift size={34} />
                </div>
              )}

              <div className="wishlist-item-content">
                <div className="wishlist-item-topline">
                  <span className="wishlist-item-category">
                    {item.category || "Other"}
                  </span>

                  <div className="wishlist-item-actions">
                    <button
                      aria-label={`Edit ${item.title}`}
                      onClick={() => openEditForm(item)}
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      aria-label={`Delete ${item.title}`}
                      onClick={() => handleDelete(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <h3>{item.title}</h3>

                {item.description && (
                  <p className="wishlist-item-description">
                    {item.description}
                  </p>
                )}

                <div className="wishlist-item-details">
                  <span>For {item.wantedFor || "Both"}</span>

                  {item.priority && item.priority !== "Normal" && (
                    <span
                      className={`wishlist-priority ${item.priority.toLowerCase()}`}
                    >
                      {item.priority} priority
                    </span>
                  )}
                </div>

                {(item.price !== null &&
                  item.price !== undefined &&
                  item.price !== "") ||
                item.store ? (
                  <div className="wishlist-item-purchase-info">
                    {item.price !== null &&
                      item.price !== undefined &&
                      item.price !== "" && (
                        <strong>
                          {Number(item.price).toLocaleString("en-US", {
                            style: "currency",
                            currency: "USD",
                          })}
                        </strong>
                      )}

                    {item.store && <span>{item.store}</span>}
                  </div>
                ) : null}

                {(item.listIds || []).length > 0 && (
                  <div className="wishlist-item-lists">
                    {lists
                      .filter((list) =>
                        item.listIds.includes(list.id)
                      )
                      .map((list) => (
                        <span key={list.id}>{list.name}</span>
                      ))}
                  </div>
                )}

                {item.productUrl && (
                  <a
                    className="wishlist-product-link"
                    href={item.productUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View product
                    <ExternalLink size={14} />
                  </a>
                )}

                {item.notes && (
                  <p className="wishlist-item-notes">
                    {item.notes}
                  </p>
                )}

                <button
                  className="wishlist-purchased-button"
                  onClick={() => handlePurchased(item)}
                >
                  <Check size={16} />
                  {item.status === "purchased"
                    ? "Move back to wanted"
                    : "Mark as purchased"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* ITEM FORM */}

      {showForm && (
        <div className="wishlist-modal-backdrop">
          <div className="wishlist-modal">
            <div className="wishlist-modal-heading">
              <div>
                <span className="section-eyebrow">
                  {editingItemId
                    ? "UPDATE YOUR WISHLIST"
                    : "SAVE SOMETHING LOVELY"}
                </span>

                <h2>
                  {editingItemId ? "Edit Item" : "Add to Wishlist"}
                </h2>
              </div>

              <button
                className="wishlist-modal-close"
                onClick={closeForm}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="wishlist-form-grid">
                <label className="full-width">
                  Item name *
                  <input
                    value={form.title}
                    onChange={(event) =>
                      updateForm("title", event.target.value)
                    }
                    placeholder="What would you love to have?"
                    required
                  />
                </label>

                <label>
                  Category
                  <input
                    list="wishlist-category-options"
                    value={form.category}
                    onChange={(event) =>
                      updateForm("category", event.target.value)
                    }
                    placeholder="e.g. Books, Home, Tech"
                  />

                  <datalist id="wishlist-category-options">
                    {availableCategories.map((category) => (
                      <option key={category} value={category} />
                    ))}
                  </datalist>
                </label>

                <label>
                  Wanted for
                  <select
                    value={form.wantedFor}
                    onChange={(event) =>
                      updateForm("wantedFor", event.target.value)
                    }
                  >
                    <option value="Both">Both</option>
                    <option value="Maddie">Maddie</option>
                    <option value="Nick">Nick</option>
                  </select>
                </label>

                <label>
                  Estimated price
                  <div className="wishlist-price-input">
                    <span>$</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.price}
                      onChange={(event) =>
                        updateForm("price", event.target.value)
                      }
                      placeholder="0.00"
                    />
                  </div>
                </label>

                <label>
                  Store
                  <input
                    value={form.store}
                    onChange={(event) =>
                      updateForm("store", event.target.value)
                    }
                    placeholder="Where can you find it?"
                  />
                </label>

                <label className="full-width">
                  Product link
                  <input
                    type="url"
                    value={form.productUrl}
                    onChange={(event) =>
                      updateForm("productUrl", event.target.value)
                    }
                    placeholder="https://..."
                  />
                </label>

                <label className="full-width">
                  Image URL
                  <input
                    type="url"
                    value={form.imageUrl}
                    onChange={(event) =>
                      updateForm("imageUrl", event.target.value)
                    }
                    placeholder="https://..."
                  />
                </label>

                <label>
                  Priority
                  <select
                    value={form.priority}
                    onChange={(event) =>
                      updateForm("priority", event.target.value)
                    }
                  >
                    <option value="Low">Low</option>
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                  </select>
                </label>

                <label>
                  Status
                  <select
                    value={form.status}
                    onChange={(event) =>
                      updateForm("status", event.target.value)
                    }
                  >
                    <option value="active">Wanted</option>
                    <option value="purchased">Purchased</option>
                  </select>
                </label>

                <div className="full-width wishlist-list-selector">
                  <span className="wishlist-form-label">
                    Add to lists
                  </span>

                  {lists.length === 0 ? (
                    <p>
                      You haven't created any lists yet. You can add
                      lists from the Wishlist page.
                    </p>
                  ) : (
                    <div className="wishlist-list-checkboxes">
                      {lists.map((list) => (
                        <label key={list.id}>
                          <input
                            type="checkbox"
                            checked={form.listIds.includes(list.id)}
                            onChange={() =>
                              toggleFormList(list.id)
                            }
                          />
                          <span>{list.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <label className="full-width">
                  Description
                  <textarea
                    value={form.description}
                    onChange={(event) =>
                      updateForm("description", event.target.value)
                    }
                    placeholder="A little more about the item..."
                    rows="2"
                  />
                </label>

                <label className="full-width">
                  Notes
                  <textarea
                    value={form.notes}
                    onChange={(event) =>
                      updateForm("notes", event.target.value)
                    }
                    placeholder="Anything else you want to remember..."
                    rows="3"
                  />
                </label>
              </div>

              {error && (
                <p className="wishlist-error">{error}</p>
              )}

              <div className="wishlist-form-actions">
                <button
                  type="button"
                  className="wishlist-cancel-button"
                  onClick={closeForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="wishlist-add-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingItemId
                      ? "Save changes"
                      : "Add to wishlist"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LIST FORM */}

      {showListForm && (
        <div className="wishlist-modal-backdrop">
          <div className="wishlist-list-modal">
            <div className="wishlist-modal-heading">
              <div>
                <span className="section-eyebrow">
                  ORGANIZE YOUR WISHLIST
                </span>

                <h2>
                  {editingListId ? "Rename List" : "Create a List"}
                </h2>
              </div>

              <button
                className="wishlist-modal-close"
                onClick={closeListForm}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleListSubmit}>
              <label>
                List name
                <input
                  autoFocus
                  value={listName}
                  onChange={(event) =>
                    setListName(event.target.value)
                  }
                  placeholder="e.g. Christmas, Books, Birthday Ideas"
                  required
                />
              </label>

              {listError && (
                <p className="wishlist-error">{listError}</p>
              )}

              <div className="wishlist-form-actions">
                <button
                  type="button"
                  className="wishlist-cancel-button"
                  onClick={closeListForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="wishlist-add-button"
                  disabled={savingList}
                >
                  {savingList
                    ? "Saving..."
                    : editingListId
                      ? "Save changes"
                      : "Create list"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
