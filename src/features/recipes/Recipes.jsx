
import { useEffect, useMemo, useState } from "react";
import {
    Plus,
    Search,
    X,
    Pencil,
    Trash2,
    Heart,
    Clock3,
    Users,
    ChefHat,
    SlidersHorizontal,
    ExternalLink,
} from "lucide-react";

import {
    RECIPE_CATEGORIES,
    subscribeToRecipes,
    addRecipe,
    updateRecipe,
    deleteRecipe,
} from "../../services/firebase/recipes";

import "./recipes.css";

const emptyForm = {
    name: "",
    description: "",
    category: "Main",
    prepTime: "",
    cookTime: "",
    servings: "",
    ingredients: "",
    instructions: "",
    sourceUrl: "",
    imageUrl: "",
    notes: "",
    isFavorite: false,
    maddieRating: "",
    nickRating: "",
};

function normalizeCategory(category) {
    if (category === "Lunch" || category === "Dinner") {
        return "Main";
    }

    return category || "Main";
}

function formatList(value) {
    if (Array.isArray(value)) {
        return value.join("\n");
    }

    return value || "";
}

function RatingStars({ value }) {
    if (value === null || value === undefined || value === "") {
        return <span className="recipe-no-rating">Not rated</span>;
    }

    const rating = Math.max(0, Math.min(5, Number(value)));

    return (
        <span
            className="recipe-rating-stars"
            aria-label={`${rating} out of 5 stars`}
        >
            <span className="recipe-stars">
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
            </span>
            <span className="recipe-rating-number">{rating}/5</span>
        </span>
    );
}

function RatingSelect({ label, value, onChange }) {
    return (
        <label>
            {label}
            <select value={value} onChange={(event) => onChange(event.target.value)}>
                <option value="">Not rated</option>
                {Array.from({ length: 10 }, (_, index) => (index + 1) * 0.5).map(
                    (rating) => (
                        <option key={rating} value={rating}>
                            {rating} / 5 stars
                        </option>
                    )
                )}
            </select>
        </label>
    );
}

export default function Recipes({ householdId }) {
    const [recipes, setRecipes] = useState([]);
    const [search, setSearch] = useState("");
    const [activeCategory, setActiveCategory] = useState("All");
    const [favoritesOnly, setFavoritesOnly] = useState(false);
    const [showFilters, setShowFilters] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [editingRecipeId, setEditingRecipeId] = useState(null);
    const [selectedRecipe, setSelectedRecipe] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!householdId) return;

        setLoading(true);

        const unsubscribe = subscribeToRecipes(householdId, (newRecipes) => {
            setRecipes(newRecipes);
            setLoading(false);
        });

        return unsubscribe;
    }, [householdId]);

    const filteredRecipes = useMemo(() => {
        const term = search.trim().toLowerCase();

        return recipes.filter((recipe) => {
            const matchesSearch =
                !term ||
                [
                    recipe.name,
                    recipe.description,
                    normalizeCategory(recipe.category),
                    recipe.notes,
                    ...(recipe.ingredients || []),
                ]
                    .filter(Boolean)
                    .some((value) => String(value).toLowerCase().includes(term));

            const matchesCategory =
                activeCategory === "All" ||
                normalizeCategory(recipe.category) === activeCategory;

            const matchesFavorite = !favoritesOnly || recipe.isFavorite;

            return matchesSearch && matchesCategory && matchesFavorite;
        });
    }, [recipes, search, activeCategory, favoritesOnly]);

    function updateForm(field, value) {
        setForm((current) => ({
            ...current,
            [field]: value,
        }));
    }

    function openAddForm() {
        setForm(emptyForm);
        setEditingRecipeId(null);
        setError("");
        setShowForm(true);
    }

    function openEditForm(recipe) {
        setForm({
            name: recipe.name || "",
            description: recipe.description || "",
            category: normalizeCategory(recipe.category),
            prepTime: recipe.prepTime || "",
            cookTime: recipe.cookTime || "",
            servings: recipe.servings || "",
            ingredients: formatList(recipe.ingredients),
            instructions: formatList(recipe.instructions),
            sourceUrl: recipe.sourceUrl || "",
            imageUrl: recipe.imageUrl || "",
            notes: recipe.notes || "",
            isFavorite: Boolean(recipe.isFavorite),
            maddieRating:
                recipe.maddieRating === null || recipe.maddieRating === undefined
                    ? ""
                    : String(recipe.maddieRating),
            nickRating:
                recipe.nickRating === null || recipe.nickRating === undefined
                    ? ""
                    : String(recipe.nickRating),
        });

        setEditingRecipeId(recipe.id);
        setSelectedRecipe(null);
        setError("");
        setShowForm(true);
    }

    function closeForm() {
        setShowForm(false);
        setEditingRecipeId(null);
        setForm(emptyForm);
        setError("");
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");

        if (!form.name.trim()) {
            setError("Please enter a recipe name.");
            return;
        }

        setSaving(true);

        const recipeData = {
            ...form,
            category: normalizeCategory(form.category),
            prepTime: form.prepTime ? Number(form.prepTime) : "",
            cookTime: form.cookTime ? Number(form.cookTime) : "",
            servings: form.servings ? Number(form.servings) : "",
            ingredients: form.ingredients
                .split("\n")
                .map((item) => item.trim())
                .filter(Boolean),
            instructions: form.instructions
                .split("\n")
                .map((item) => item.trim())
                .filter(Boolean),
            maddieRating: form.maddieRating === "" ? null : Number(form.maddieRating),
            nickRating: form.nickRating === "" ? null : Number(form.nickRating),
        };

        try {
            if (editingRecipeId) {
                await updateRecipe(householdId, editingRecipeId, recipeData);
            } else {
                await addRecipe(householdId, recipeData);
            }

            closeForm();
        } catch (err) {
            console.error("Could not save recipe:", err);
            setError(err.message || "We couldn't save that recipe. Please try again.");
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete(recipeId) {
        const confirmed = window.confirm(
            "Are you sure you want to delete this recipe?"
        );

        if (!confirmed) return;

        try {
            await deleteRecipe(householdId, recipeId);
            setSelectedRecipe(null);
        } catch (err) {
            console.error("Could not delete recipe:", err);
            setError("We couldn't delete that recipe. Please try again.");
        }
    }

    async function toggleFavorite(recipe) {
        try {
            await updateRecipe(householdId, recipe.id, {
                ...recipe,
                isFavorite: !recipe.isFavorite,
            });
        } catch (err) {
            console.error("Could not update favorite:", err);
            setError("We couldn't update that favorite. Please try again.");
        }
    }

    return (
        <div className="recipes-page">
            <div className="recipes-heading">
                <div>
                    <span className="section-eyebrow">FROM OUR KITCHEN</span>
                    <h1>Recipes</h1>
                    <p>A little collection of things we love to make.</p>
                </div>

                <button className="add-recipe-button" onClick={openAddForm}>
                    <Plus size={17} />
                    Add recipe
                </button>
            </div>

            <div className="recipes-toolbar">
                <div className="recipes-count">
                    <ChefHat size={20} />
                    <div>
                        <strong>{filteredRecipes.length}</strong>
                        <span>{filteredRecipes.length === 1 ? "recipe" : "recipes"}</span>
                    </div>
                </div>

                <div className="recipes-toolbar-actions">
                    <div className="recipes-search">
                        <Search size={17} />
                        <input
                            type="search"
                            placeholder="Search recipes..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                        {search && (
                            <button onClick={() => setSearch("")} aria-label="Clear search">
                                <X size={15} />
                            </button>
                        )}
                    </div>

                    <button
                        className={`recipe-filter-button ${showFilters ? "active" : ""}`}
                        onClick={() => setShowFilters((current) => !current)}
                    >
                        <SlidersHorizontal size={16} />
                        Filters
                    </button>
                </div>
            </div>

            {showFilters && (
                <div className="recipe-filter-panel">
                    <label className="recipe-favorite-filter">
                        <input
                            type="checkbox"
                            checked={favoritesOnly}
                            onChange={(event) => setFavoritesOnly(event.target.checked)}
                        />
                        Show favorites only
                    </label>
                </div>
            )}

            <div className="recipe-category-tabs">
                {["All", ...RECIPE_CATEGORIES].map((category) => (
                    <button
                        key={category}
                        className={activeCategory === category ? "active" : ""}
                        onClick={() => setActiveCategory(category)}
                    >
                        {category}
                    </button>
                ))}
            </div>

            {error && !showForm && <p className="recipe-error">{error}</p>}

            {loading ? (
                <div className="recipes-empty">
                    <p>Gathering your recipes...</p>
                </div>
            ) : filteredRecipes.length === 0 ? (
                <div className="recipes-empty">
                    <ChefHat size={36} />
                    <h3>
                        {recipes.length === 0
                            ? "Your recipe book is waiting."
                            : "No recipes found."}
                    </h3>
                    <p>
                        {recipes.length === 0
                            ? "Add a favorite recipe to get your collection started."
                            : "Try changing your search or filters."}
                    </p>
                    {recipes.length === 0 && (
                        <button onClick={openAddForm}>
                            <Plus size={16} />
                            Add your first recipe
                        </button>
                    )}
                </div>
            ) : (
                <div className="recipes-grid">
                    {filteredRecipes.map((recipe) => (
                        <article className="recipe-card" key={recipe.id}>
                            <button
                                className="recipe-card-main"
                                onClick={() =>
                                    setSelectedRecipe({
                                        ...recipe,
                                        category: normalizeCategory(recipe.category),
                                    })
                                }
                            >
                                {recipe.imageUrl ? (
                                    <img
                                        className="recipe-card-image"
                                        src={recipe.imageUrl}
                                        alt={recipe.name}
                                    />
                                ) : (
                                    <div className="recipe-card-placeholder">
                                        <ChefHat size={38} />
                                    </div>
                                )}

                                <div className="recipe-card-content">
                                    <span className="recipe-card-category">
                                        {normalizeCategory(recipe.category)}
                                    </span>
                                    <h3>{recipe.name}</h3>
                                    {recipe.description && <p>{recipe.description}</p>}

                                    <div className="recipe-card-meta">
                                        {recipe.prepTime !== "" && (
                                            <span>
                                                <Clock3 size={14} /> Prep {recipe.prepTime} min
                                            </span>
                                        )}
                                        {recipe.servings !== "" && (
                                            <span>
                                                <Users size={14} /> {recipe.servings} servings
                                            </span>
                                        )}
                                    </div>

                                    <div className="recipe-card-ratings">
                                        <span>
                                            Maddie <RatingStars value={recipe.maddieRating} />
                                        </span>
                                        <span>
                                            Nick <RatingStars value={recipe.nickRating} />
                                        </span>
                                    </div>
                                </div>
                            </button>

                            <div className="recipe-card-actions">
                                <button
                                    className={`recipe-favorite-button ${recipe.isFavorite ? "favorited" : ""}`}
                                    onClick={() => toggleFavorite(recipe)}
                                    aria-label={recipe.isFavorite ? "Remove favorite" : "Add favorite"}
                                >
                                    <Heart
                                        size={17}
                                        fill={recipe.isFavorite ? "currentColor" : "none"}
                                    />
                                </button>
                                <button
                                    onClick={() => openEditForm(recipe)}
                                    aria-label={`Edit ${recipe.name}`}
                                >
                                    <Pencil size={16} />
                                </button>
                                <button
                                    onClick={() => handleDelete(recipe.id)}
                                    aria-label={`Delete ${recipe.name}`}
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {selectedRecipe && (
                <div
                    className="recipe-modal-backdrop"
                    onClick={() => setSelectedRecipe(null)}
                >
                    <div
                        className="recipe-modal recipe-detail-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="recipe-modal-heading">
                            <div>
                                <span className="section-eyebrow">
                                    {normalizeCategory(selectedRecipe.category)}
                                </span>
                                <h2>{selectedRecipe.name}</h2>
                            </div>
                            <button
                                onClick={() => setSelectedRecipe(null)}
                                aria-label="Close"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {selectedRecipe.imageUrl && (
                            <img
                                className="recipe-detail-image"
                                src={selectedRecipe.imageUrl}
                                alt={selectedRecipe.name}
                            />
                        )}

                        {selectedRecipe.description && (
                            <p className="recipe-detail-description">
                                {selectedRecipe.description}
                            </p>
                        )}

                        <div className="recipe-detail-meta">
                            {selectedRecipe.prepTime !== "" && (
                                <span>Prep: {selectedRecipe.prepTime} min</span>
                            )}
                            {selectedRecipe.cookTime !== "" && (
                                <span>Cook: {selectedRecipe.cookTime} min</span>
                            )}
                            {selectedRecipe.servings !== "" && (
                                <span>Serves: {selectedRecipe.servings}</span>
                            )}
                        </div>

                        <div className="recipe-detail-ratings">
                            <div>
                                <span>Maddie's rating</span>
                                <RatingStars value={selectedRecipe.maddieRating} />
                            </div>
                            <div>
                                <span>Nick's rating</span>
                                <RatingStars value={selectedRecipe.nickRating} />
                            </div>
                        </div>

                        <section className="recipe-detail-section">
                            <h3>Ingredients</h3>
                            {selectedRecipe.ingredients?.length ? (
                                <ul>
                                    {selectedRecipe.ingredients.map((ingredient, index) => (
                                        <li key={index}>{ingredient}</li>
                                    ))}
                                </ul>
                            ) : (
                                <p>No ingredients added yet.</p>
                            )}
                        </section>

                        <section className="recipe-detail-section">
                            <h3>Instructions</h3>
                            {selectedRecipe.instructions?.length ? (
                                <ol>
                                    {selectedRecipe.instructions.map((instruction, index) => (
                                        <li key={index}>{instruction}</li>
                                    ))}
                                </ol>
                            ) : (
                                <p>No instructions added yet.</p>
                            )}
                        </section>

                        {selectedRecipe.notes && (
                            <section className="recipe-detail-section">
                                <h3>Notes</h3>
                                <p>{selectedRecipe.notes}</p>
                            </section>
                        )}

                        {selectedRecipe.sourceUrl && (
                            <a
                                className="recipe-source-link"
                                href={selectedRecipe.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                            >
                                View original recipe <ExternalLink size={15} />
                            </a>
                        )}

                        <div className="recipe-form-actions">
                            <button
                                className="recipe-cancel-button"
                                onClick={() => setSelectedRecipe(null)}
                            >
                                Close
                            </button>
                            <button
                                className="add-recipe-button"
                                onClick={() => openEditForm(selectedRecipe)}
                            >
                                <Pencil size={15} />
                                Edit recipe
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showForm && (
                <div className="recipe-modal-backdrop">
                    <div className="recipe-modal">
                        <div className="recipe-modal-heading">
                            <div>
                                <span className="section-eyebrow">
                                    {editingRecipeId
                                        ? "UPDATE OUR RECIPE BOOK"
                                        : "ADD TO OUR RECIPE BOOK"}
                                </span>
                                <h2>{editingRecipeId ? "Edit recipe" : "New recipe"}</h2>
                            </div>
                            <button onClick={closeForm} aria-label="Close form">
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div className="recipe-form-grid">
                                <label className="full-width">
                                    Recipe name *
                                    <input
                                        value={form.name}
                                        onChange={(event) =>
                                            updateForm("name", event.target.value)
                                        }
                                        placeholder="What are we making?"
                                        required
                                    />
                                </label>

                                <label className="full-width">
                                    Description
                                    <textarea
                                        value={form.description}
                                        onChange={(event) =>
                                            updateForm("description", event.target.value)
                                        }
                                        placeholder="A little description..."
                                        rows="2"
                                    />
                                </label>

                                <label>
                                    Category
                                    <select
                                        value={form.category}
                                        onChange={(event) =>
                                            updateForm("category", event.target.value)
                                        }
                                    >
                                        {RECIPE_CATEGORIES.map((category) => (
                                            <option key={category}>{category}</option>
                                        ))}
                                    </select>
                                </label>

                                <label>
                                    Servings
                                    <input
                                        type="number"
                                        min="1"
                                        value={form.servings}
                                        onChange={(event) =>
                                            updateForm("servings", event.target.value)
                                        }
                                    />
                                </label>

                                <label>
                                    Prep time (minutes)
                                    <input
                                        type="number"
                                        min="0"
                                        value={form.prepTime}
                                        onChange={(event) =>
                                            updateForm("prepTime", event.target.value)
                                        }
                                    />
                                </label>

                                <label>
                                    Cook time (minutes)
                                    <input
                                        type="number"
                                        min="0"
                                        value={form.cookTime}
                                        onChange={(event) =>
                                            updateForm("cookTime", event.target.value)
                                        }
                                    />
                                </label>

                                <label className="full-width">
                                    Cover image URL
                                    <input
                                        type="url"
                                        value={form.imageUrl}
                                        onChange={(event) =>
                                            updateForm("imageUrl", event.target.value)
                                        }
                                        placeholder="https://..."
                                    />
                                </label>

                                <label className="full-width">
                                    Ingredients
                                    <textarea
                                        value={form.ingredients}
                                        onChange={(event) =>
                                            updateForm("ingredients", event.target.value)
                                        }
                                        placeholder={"Enter one ingredient per line\nExample: 1 cup flour"}
                                        rows="6"
                                    />
                                </label>

                                <label className="full-width">
                                    Instructions
                                    <textarea
                                        value={form.instructions}
                                        onChange={(event) =>
                                            updateForm("instructions", event.target.value)
                                        }
                                        placeholder={"Enter one step per line\nExample: Preheat the oven to 350°F."}
                                        rows="6"
                                    />
                                </label>

                                <div className="full-width recipe-form-section">
                                    <h3>Our ratings</h3>
                                    <p>Rate each recipe separately, from 0.5 to 5 stars.</p>
                                </div>

                                <RatingSelect
                                    label="Maddie's rating"
                                    value={form.maddieRating}
                                    onChange={(value) =>
                                        updateForm("maddieRating", value)
                                    }
                                />

                                <RatingSelect
                                    label="Nick's rating"
                                    value={form.nickRating}
                                    onChange={(value) =>
                                        updateForm("nickRating", value)
                                    }
                                />

                                <label className="full-width">
                                    Original recipe URL
                                    <input
                                        type="url"
                                        value={form.sourceUrl}
                                        onChange={(event) =>
                                            updateForm("sourceUrl", event.target.value)
                                        }
                                        placeholder="https://..."
                                    />
                                </label>

                                <label className="full-width">
                                    Notes
                                    <textarea
                                        value={form.notes}
                                        onChange={(event) =>
                                            updateForm("notes", event.target.value)
                                        }
                                        placeholder="Changes we made, things to remember..."
                                        rows="3"
                                    />
                                </label>

                                <label className="recipe-favorite-checkbox full-width">
                                    <input
                                        type="checkbox"
                                        checked={form.isFavorite}
                                        onChange={(event) =>
                                            updateForm("isFavorite", event.target.checked)
                                        }
                                    />
                                    Save as a favorite
                                </label>
                            </div>

                            {error && <p className="recipe-error">{error}</p>}

                            <div className="recipe-form-actions">
                                <button
                                    type="button"
                                    className="recipe-cancel-button"
                                    onClick={closeForm}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="add-recipe-button"
                                    disabled={saving}
                                >
                                    {saving
                                        ? "Saving..."
                                        : editingRecipeId
                                            ? "Save changes"
                                            : "Add recipe"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
