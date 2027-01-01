"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Upload,
  Trash2,
  Edit3,
  Power,
  Tag,
  Clock,
  ImageIcon,
  X,
  CheckCircle2,
  Search,
  FolderPlus,
  Layers,
  Eye,
  EyeOff,
  Sparkles,
  Film,
  Star,
  Loader2,
} from "lucide-react";
import { MenuGroup, MenuItem, ProductVideo } from "@/types";
import {
  addSectionToMenu,
  deleteMenuGroup,
  deleteProduct,
  getItemImages,
  getProductPricing,
  removeSectionFromMenu,
  saveMenuGroup,
  saveProduct,
  toggleMenuActive,
  toggleProductAvailability,
} from "@/lib/orders";
import { formatDuration, formatFileSize } from "@/lib/imageCompress";
import { uploadProductImage, uploadProductVideo } from "@/lib/mediaUpload";

const MAX_IMAGES = 10;
const MAX_VIDEOS = 10;

function toDatetimeLocalValue(ts?: number): string {
  if (!ts) return "";
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function isHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  return trimmed.startsWith("http://") || trimmed.startsWith("https://");
}

export default function ProductManager({
  menus,
  products,
}: {
  menus: MenuGroup[];
  products: MenuItem[];
}) {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedMenuId, setSelectedMenuId] = useState<string>("");

  const [showMenuForm, setShowMenuForm] = useState(false);
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [menuNameInput, setMenuNameInput] = useState("");
  const [menuSubtitleInput, setMenuSubtitleInput] = useState("");
  const [menuSectionsInput, setMenuSectionsInput] = useState("");
  const [savingMenu, setSavingMenu] = useState(false);
  const [menuError, setMenuError] = useState("");

  const [newSectionInput, setNewSectionInput] = useState("");
  const [addingSection, setAddingSection] = useState(false);

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemSection, setItemSection] = useState("");
  const [customSectionMode, setCustomSectionMode] = useState(false);
  const [customSectionText, setCustomSectionText] = useState("");
  const [itemName, setItemName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");

  const [enableCustomOffer, setEnableCustomOffer] = useState(false);
  const [offerPrice, setOfferPrice] = useState("");
  const [offerStart, setOfferStart] = useState("");
  const [offerEnd, setOfferEnd] = useState("");

  const [images, setImages] = useState<string[]>([]);
  const [imageUrlDraft, setImageUrlDraft] = useState("");
  const [uploadingImages, setUploadingImages] = useState(false);
  const [imageProgressText, setImageProgressText] = useState("");
  const [imageCompressionLog, setImageCompressionLog] = useState("");

  const [videos, setVideos] = useState<ProductVideo[]>([]);
  const [videoUrlDraft, setVideoUrlDraft] = useState("");
  const [uploadingVideos, setUploadingVideos] = useState(false);
  const [videoProgressText, setVideoProgressText] = useState("");
  const [videoUploadLog, setVideoUploadLog] = useState("");

  const [isAvailable, setIsAvailable] = useState(true);
  const [savingItem, setSavingItem] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [sectionFilter, setSectionFilter] = useState<string>("ALL");

  useEffect(() => {
    if (menus.length === 0) {
      setSelectedMenuId("");
      return;
    }
    if (!selectedMenuId || !menus.some((m) => m.id === selectedMenuId)) {
      setSelectedMenuId(menus[0].id);
    }
  }, [menus, selectedMenuId]);

  const selectedMenu = useMemo(
    () => menus.find((m) => m.id === selectedMenuId) || null,
    [menus, selectedMenuId]
  );

  const menuProducts = useMemo(
    () => products.filter((p) => p.menuId === selectedMenuId),
    [products, selectedMenuId]
  );

  const availableSections = useMemo(() => {
    const set = new Set<string>(selectedMenu?.sections || []);
    menuProducts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [selectedMenu, menuProducts]);

  useEffect(() => {
    setSectionFilter("ALL");
    if (!editingItemId) {
      if (availableSections.length > 0) {
        setItemSection((prev) =>
          availableSections.includes(prev) ? prev : availableSections[0]
        );
        setCustomSectionMode(false);
      } else {
        setItemSection("");
        setCustomSectionMode(true);
      }
    }
  }, [selectedMenuId, availableSections, editingItemId]);

  const offerPreview = useMemo(() => {
    const reg = Number(price);
    const off = Number(offerPrice);
    if (!enableCustomOffer || !reg || !off || off <= 0 || off >= reg) {
      return null;
    }
    const save = reg - off;
    const pct = Math.round((save / reg) * 100);
    return { save, pct };
  }, [enableCustomOffer, price, offerPrice]);

  const openCreateMenuForm = () => {
    setEditingMenuId(null);
    setMenuNameInput("");
    setMenuSubtitleInput("");
    setMenuSectionsInput("");
    setMenuError("");
    setShowMenuForm(true);
  };

  const openEditMenuForm = (menu: MenuGroup) => {
    setEditingMenuId(menu.id);
    setMenuNameInput(menu.name);
    setMenuSubtitleInput(menu.subtitle || "");
    setMenuSectionsInput((menu.sections || []).join(", "));
    setMenuError("");
    setShowMenuForm(true);
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    setMenuError("");
    if (!menuNameInput.trim()) {
      setMenuError("Enter a Menu Name (e.g. Harsha Waffles or Ice Creams).");
      return;
    }

    const parsedSections = menuSectionsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      setSavingMenu(true);
      const savedId = await saveMenuGroup({
        id: editingMenuId || undefined,
        name: menuNameInput,
        subtitle: menuSubtitleInput,
        sections: parsedSections,
        sortOrder: editingMenuId
          ? menus.find((m) => m.id === editingMenuId)?.sortOrder ?? 10
          : (menus.length + 1) * 10,
      });
      setSelectedMenuId(savedId);
      setShowMenuForm(false);
      setEditingMenuId(null);
      setMenuNameInput("");
      setMenuSubtitleInput("");
      setMenuSectionsInput("");
    } catch (err) {
      console.error("Save menu error:", err);
      setMenuError(
        "Could not save menu. Check Firestore Rules for the 'menus' collection."
      );
    } finally {
      setSavingMenu(false);
    }
  };

  const handleDeleteMenu = async (menu: MenuGroup) => {
    const count = products.filter((p) => p.menuId === menu.id).length;
    const ok = window.confirm(
      count > 0
        ? `Delete menu "${menu.name}" AND all ${count} item(s) inside it?`
        : `Delete menu "${menu.name}"?`
    );
    if (!ok) return;
    await deleteMenuGroup(menu.id);
  };

  const handleQuickAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMenu || !newSectionInput.trim()) return;
    try {
      setAddingSection(true);
      const name = newSectionInput.trim();
      await addSectionToMenu(selectedMenu.id, name);
      setItemSection(name);
      setCustomSectionMode(false);
      setNewSectionInput("");
    } finally {
      setAddingSection(false);
    }
  };

  const handleRemoveSection = async (sectionName: string) => {
    if (!selectedMenu) return;
    const usedCount = menuProducts.filter(
      (p) => p.category === sectionName
    ).length;
    if (usedCount > 0) {
      window.alert(
        `Section "${sectionName}" still has ${usedCount} item(s). Move or delete those items first.`
      );
      return;
    }
    await removeSectionFromMenu(selectedMenu.id, sectionName);
  };

  const resetItemForm = () => {
    setEditingItemId(null);
    setItemName("");
    setDescription("");
    setPrice("");
    setEnableCustomOffer(false);
    setOfferPrice("");
    setOfferStart("");
    setOfferEnd("");
    setImages([]);
    setImageUrlDraft("");
    setImageCompressionLog("");
    setVideos([]);
    setVideoUrlDraft("");
    setVideoUploadLog("");
    setCustomSectionText("");
    setIsAvailable(true);
    setError("");
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (videoInputRef.current) videoInputRef.current.value = "";
  };

  const startEditItem = (item: MenuItem) => {
    const hasOffer = typeof item.offerPrice === "number" && item.offerPrice > 0;
    setSelectedMenuId(item.menuId);
    setEditingItemId(item.id);
    setItemSection(item.category);
    setCustomSectionMode(false);
    setCustomSectionText("");
    setItemName(item.name);
    setDescription(item.description || "");
    setPrice(String(item.price));
    setEnableCustomOffer(hasOffer);
    setOfferPrice(hasOffer ? String(item.offerPrice) : "");
    setOfferStart(toDatetimeLocalValue(item.offerStartAt));
    setOfferEnd(toDatetimeLocalValue(item.offerEndAt));
    setImages(getItemImages(item));
    setVideos(item.videos || []);
    setImageCompressionLog("");
    setVideoUploadLog("");
    setIsAvailable(item.isAvailable);
    setFeedback("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const preselectSectionForAdd = (sectionName: string) => {
    resetItemForm();
    setItemSection(sectionName);
    setCustomSectionMode(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleCustomOffer = () => {
    setEnableCustomOffer((prev) => {
      const next = !prev;
      if (!next) {
        setOfferPrice("");
        setOfferStart("");
        setOfferEnd("");
      }
      return next;
    });
  };

  const handleImagesPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setError("");
    setImageCompressionLog("");

    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      setError(`Maximum ${MAX_IMAGES} images allowed per item.`);
      if (imageInputRef.current) imageInputRef.current.value = "";
      return;
    }

    const toProcess = files.slice(0, remaining);
    if (files.length > remaining) {
      setError(
        `Only ${remaining} more image(s) can be added (max ${MAX_IMAGES} per item).`
      );
    }

    try {
      setUploadingImages(true);
      const uploadedUrls: string[] = [];
      let totalOrig = 0;
      let totalComp = 0;

      for (let i = 0; i < toProcess.length; i++) {
        const file = toProcess[i];
        setImageProgressText(
          `Compressing & uploading image ${i + 1}/${toProcess.length}...`
        );
        const res = await uploadProductImage(file, (pct) => {
          setImageProgressText(
            `Uploading image ${i + 1}/${toProcess.length} (${pct}%)...`
          );
        });
        uploadedUrls.push(res.url);
        totalOrig += res.originalBytes;
        totalComp += res.compressedBytes;
      }

      setImages((prev) => [...prev, ...uploadedUrls].slice(0, MAX_IMAGES));
      setImageCompressionLog(
        `Uploaded ${uploadedUrls.length} image(s): ${formatFileSize(
          totalOrig
        )} → ${formatFileSize(totalComp)} (all ≤ 750 KB)`
      );
    } catch (err: unknown) {
      console.error("Image upload error:", err);
      const msg =
        err instanceof Error ? err.message : "Failed to upload images.";
      setError(
        msg.includes("storage/")
          ? "Firebase Storage blocked the upload. Enable Build → Storage in Firebase Console and publish Storage Rules."
          : msg
      );
    } finally {
      setUploadingImages(false);
      setImageProgressText("");
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const handleAddImageUrl = () => {
    const clean = imageUrlDraft.trim();
    if (!clean) return;
    if (!isHttpUrl(clean)) {
      setError("Image URL must start with https:// or http://");
      return;
    }
    if (images.length >= MAX_IMAGES) {
      setError(`Maximum ${MAX_IMAGES} images allowed per item.`);
      return;
    }
    setError("");
    setImages((prev) => [...prev, clean]);
    setImageUrlDraft("");
  };

  const setAsCoverImage = (idx: number) => {
    if (idx === 0) return;
    setImages((prev) => {
      const next = [...prev];
      const [picked] = next.splice(idx, 1);
      return [picked, ...next];
    });
  };

  const handleVideosPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setError("");
    setVideoUploadLog("");

    const remaining = MAX_VIDEOS - videos.length;
    if (remaining <= 0) {
      setError(`Maximum ${MAX_VIDEOS} videos allowed per item.`);
      if (videoInputRef.current) videoInputRef.current.value = "";
      return;
    }

    const toProcess = files.slice(0, remaining);
    if (files.length > remaining) {
      setError(
        `Only ${remaining} more video(s) can be added (max ${MAX_VIDEOS} per item).`
      );
    }

    try {
      setUploadingVideos(true);
      const uploaded: ProductVideo[] = [];
      const skippedErrors: string[] = [];

      for (let i = 0; i < toProcess.length; i++) {
        const file = toProcess[i];
        setVideoProgressText(
          `Uploading video ${i + 1}/${toProcess.length}...`
        );
        try {
          const res = await uploadProductVideo(file, (pct) => {
            setVideoProgressText(
              `Uploading video ${i + 1}/${toProcess.length}: ${file.name} (${pct}%)`
            );
          });
          uploaded.push({
            url: res.url,
            duration: res.duration,
            name: res.name,
          });
        } catch (fileErr: unknown) {
          const msg =
            fileErr instanceof Error ? fileErr.message : "Video rejected.";
          if (msg.includes("storage/")) {
            throw fileErr;
          }
          skippedErrors.push(msg);
        }
      }

      if (uploaded.length > 0) {
        setVideos((prev) => [...prev, ...uploaded].slice(0, MAX_VIDEOS));
        setVideoUploadLog(
          `Uploaded ${uploaded.length} video(s) ready for customer gallery.`
        );
      }
      if (skippedErrors.length > 0) {
        setError(skippedErrors.join(" "));
      }
    } catch (err: unknown) {
      console.error("Video upload error:", err);
      const msg =
        err instanceof Error ? err.message : "Failed to upload video.";
      setError(
        msg.includes("storage/")
          ? "Firebase Storage blocked the video upload. Enable Build → Storage in Firebase Console and publish Storage Rules."
          : msg
      );
    } finally {
      setUploadingVideos(false);
      setVideoProgressText("");
      if (videoInputRef.current) videoInputRef.current.value = "";
    }
  };

  const handleAddVideoUrl = () => {
    const clean = videoUrlDraft.trim();
    if (!clean) return;
    if (!isHttpUrl(clean)) {
      setError("Video URL must start with https:// or http://");
      return;
    }
    if (videos.length >= MAX_VIDEOS) {
      setError(`Maximum ${MAX_VIDEOS} videos allowed per item.`);
      return;
    }
    setError("");
    setVideos((prev) => [
      ...prev,
      { url: clean, name: `Video ${prev.length + 1}` },
    ]);
    setVideoUrlDraft("");
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFeedback("");

    if (!selectedMenu) {
      setError("Please create or select a Menu first.");
      return;
    }

    const finalSection = customSectionMode
      ? customSectionText.trim()
      : itemSection.trim();

    if (!finalSection) {
      setError("Enter or select a Section name (e.g. Mini Waffles, Brownies).");
      return;
    }

    if (!itemName.trim()) {
      setError("Enter the Item Name.");
      return;
    }

    const numPrice = Number(price);
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      setError("Enter a valid regular price greater than 0.");
      return;
    }

    let numOffer: number | null = null;
    let startTs: number | null = null;
    let endTs: number | null = null;

    if (enableCustomOffer) {
      numOffer = offerPrice.trim() ? Number(offerPrice) : null;
      if (!numOffer || !Number.isFinite(numOffer) || numOffer <= 0) {
        setError(
          "Enter an Offer Price (or turn off Custom Offer if no offer is needed)."
        );
        return;
      }
      if (numOffer >= numPrice) {
        setError("Offer Price must be lower than the Regular Price.");
        return;
      }

      if (offerStart.trim()) {
        const parsedStart = new Date(offerStart).getTime();
        if (Number.isFinite(parsedStart)) startTs = parsedStart;
      }
      if (offerEnd.trim()) {
        const parsedEnd = new Date(offerEnd).getTime();
        if (Number.isFinite(parsedEnd)) endTs = parsedEnd;
      }
      if (startTs && endTs && endTs <= startTs) {
        setError("Offer End Time must be after Offer Start Time.");
        return;
      }
    }

    try {
      setSavingItem(true);
      await saveProduct({
        id: editingItemId || undefined,
        menuId: selectedMenu.id,
        menuName: selectedMenu.name,
        category: finalSection,
        name: itemName,
        description,
        price: numPrice,
        offerPrice: numOffer,
        offerStartAt: startTs,
        offerEndAt: endTs,
        images,
        videos,
        isAvailable,
      });

      setFeedback(
        editingItemId
          ? `"${itemName.trim()}" updated in ${selectedMenu.name} → ${finalSection}.`
          : `"${itemName.trim()}" added to ${selectedMenu.name} → ${finalSection}.`
      );
      setItemSection(finalSection);
      setCustomSectionMode(false);
      resetItemForm();
    } catch (err) {
      console.error("Save item error:", err);
      setError(
        "Failed to save item. Check Firestore Rules for 'products' and 'menus'."
      );
    } finally {
      setSavingItem(false);
    }
  };

  const groupedItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = menuProducts.filter((p) => {
      if (sectionFilter !== "ALL" && p.category !== sectionFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q))
      );
    });

    const map = new Map<string, MenuItem[]>();
    const orderedSections =
      sectionFilter === "ALL" ? availableSections : [sectionFilter];
    orderedSections.forEach((sec) => {
      if (!q) map.set(sec, []);
    });

    filtered.forEach((item) => {
      const list = map.get(item.category) || [];
      list.push(item);
      map.set(item.category, list);
    });

    return Array.from(map.entries());
  }, [menuProducts, sectionFilter, search, availableSections]);

  return (
    <div className="space-y-6">
      {/* STEP 1: MENUS BAR */}
      <section className="rounded-3xl bg-[#320C03] border-2 border-[#FAB20A]/60 p-6 space-y-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#FAB20A] flex items-center gap-2">
              <Layers className="w-5 h-5" />
              1. Your Shop Menus ({menus.length})
            </h2>
            <p className="mt-1 text-sm text-[#FDF0C2]/80">
              Create menus (Waffles, Desserts, Ice Creams, Shakes) and manage
              sections and items inside each one.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateMenuForm}
            className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#FFE033] via-[#FAB20A] to-[#E5830F] text-[#240701] font-black text-sm sm:text-base flex items-center gap-2 shadow-lg active:scale-95 transition"
          >
            <FolderPlus className="w-5 h-5" />
            Add New Menu
          </button>
        </div>

        {showMenuForm && (
          <form
            onSubmit={handleSaveMenu}
            className="rounded-2xl bg-[#240701] border-2 border-[#FAB20A]/80 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-black uppercase tracking-wider text-[#FDD90C]">
                {editingMenuId ? "Edit Menu" : "Create New Menu"}
              </p>
              <button
                type="button"
                onClick={() => setShowMenuForm(false)}
                className="p-1.5 rounded-lg text-[#FDF0C2]/80 hover:text-[#FCF9EE]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-bold text-[#FDF0C2] mb-1.5">
                  Menu Name *
                </label>
                <input
                  type="text"
                  required
                  value={menuNameInput}
                  onChange={(e) => setMenuNameInput(e.target.value)}
                  placeholder="e.g. Harsha Waffles"
                  className="w-full rounded-xl bg-[#320C03] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3 text-base font-semibold text-[#FCF9EE] outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#FDF0C2] mb-1.5">
                  Subtitle / Tagline (Optional)
                </label>
                <input
                  type="text"
                  value={menuSubtitleInput}
                  onChange={(e) => setMenuSubtitleInput(e.target.value)}
                  placeholder="e.g. Fresh • Crispy • Hot"
                  className="w-full rounded-xl bg-[#320C03] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3 text-base text-[#FCF9EE] outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#FDF0C2] mb-1.5">
                  Sections (comma-separated)
                </label>
                <input
                  type="text"
                  value={menuSectionsInput}
                  onChange={(e) => setMenuSectionsInput(e.target.value)}
                  placeholder="Mini Waffles, Large Waffles, Milk Shakes"
                  className="w-full rounded-xl bg-[#320C03] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3 text-base text-[#FCF9EE] outline-none"
                />
              </div>
            </div>

            {menuError && (
              <p className="text-sm font-bold text-[#FF77C8]">{menuError}</p>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowMenuForm(false)}
                className="px-5 py-2.5 rounded-xl bg-[#320C03] border border-[#7E2107] text-sm font-bold text-[#FDF0C2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingMenu}
                className="px-6 py-2.5 rounded-xl bg-[#FAB20A] text-[#240701] font-black text-sm active:scale-95 disabled:opacity-50"
              >
                {savingMenu
                  ? "Saving..."
                  : editingMenuId
                  ? "Update Menu"
                  : "Create Menu"}
              </button>
            </div>
          </form>
        )}

        {menus.length === 0 ? (
          <div className="rounded-2xl bg-[#240701] border-2 border-dashed border-[#FAB20A]/45 p-8 text-center space-y-2">
            <p className="text-base font-extrabold text-[#FAB20A]">
              No Menus Created Yet
            </p>
            <p className="text-sm text-[#FDF0C2]/80">
              Click <strong>Add New Menu</strong> above to create your first
              menu.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3.5">
            {menus.map((menu) => {
              const isSelected = menu.id === selectedMenuId;
              const itemCount = products.filter(
                (p) => p.menuId === menu.id
              ).length;

              return (
                <div
                  key={menu.id}
                  onClick={() => {
                    setSelectedMenuId(menu.id);
                    resetItemForm();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setSelectedMenuId(menu.id);
                      resetItemForm();
                    }
                  }}
                  className={`cursor-pointer rounded-2xl border-2 px-5 py-4 flex items-center gap-4 transition min-w-[260px] ${
                    isSelected
                      ? "bg-gradient-to-br from-[#4D1506] to-[#2B0801] border-[#FDD90C] shadow-[0_0_28px_rgba(250,178,10,0.28)]"
                      : "bg-[#240701] border-[#7E2107] hover:border-[#FAB20A]/70"
                  } ${!menu.isActive ? "opacity-60" : ""}`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-base font-black truncate ${
                          isSelected ? "text-[#FDD90C]" : "text-[#FCF9EE]"
                        }`}
                      >
                        {menu.name}
                      </span>
                      {!menu.isActive && (
                        <span className="px-2 py-0.5 rounded bg-[#D10D1F]/30 text-[11px] font-black text-red-200">
                          HIDDEN
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-[#FDF0C2]/80">
                      {(menu.sections || []).length} sections • {itemCount}{" "}
                      {itemCount === 1 ? "item" : "items"}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openEditMenuForm(menu)}
                      className="p-2 rounded-xl bg-[#320C03] border border-[#FAB20A]/50 text-[#FAB20A] hover:bg-[#FAB20A] hover:text-[#240701]"
                      title="Edit menu"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleMenuActive(menu.id, !menu.isActive)}
                      className="p-2 rounded-xl bg-[#320C03] border border-[#7E2107] text-[#FDF0C2]"
                      title={
                        menu.isActive
                          ? "Hide from customers"
                          : "Show to customers"
                      }
                    >
                      {menu.isActive ? (
                        <Eye className="w-4 h-4" />
                      ) : (
                        <EyeOff className="w-4 h-4 text-[#F632AB]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMenu(menu)}
                      className="p-2 rounded-xl bg-[#320C03] border border-[#D10D1F]/60 text-[#D10D1F]"
                      title="Delete menu"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* STEP 2 & 3: SECTIONS + ITEMS */}
      {selectedMenu && (
        <>
          <section className="rounded-3xl bg-[#320C03] border border-[#F5CA49]/45 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-base sm:text-lg font-black text-[#FAB20A]">
                  2. Sections inside &ldquo;{selectedMenu.name}&rdquo;
                </h3>
                <p className="text-sm text-[#FDF0C2]/80">
                  Add sections to group your items cleanly.
                </p>
              </div>

              <form
                onSubmit={handleQuickAddSection}
                className="flex items-center gap-2.5 w-full sm:w-auto"
              >
                <input
                  type="text"
                  value={newSectionInput}
                  onChange={(e) => setNewSectionInput(e.target.value)}
                  placeholder="New section name..."
                  className="flex-1 sm:w-64 rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3 text-sm sm:text-base text-[#FCF9EE] outline-none"
                />
                <button
                  type="submit"
                  disabled={addingSection || !newSectionInput.trim()}
                  className="px-5 py-3 rounded-xl bg-[#FAB20A] text-[#240701] text-sm font-black flex items-center gap-1.5 disabled:opacity-45"
                >
                  <Plus className="w-4 h-4" />
                  Add Section
                </button>
              </form>
            </div>

            {availableSections.length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {availableSections.map((sec) => {
                  const secCount = menuProducts.filter(
                    (p) => p.category === sec
                  ).length;
                  return (
                    <span
                      key={sec}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#240701] border border-[#FAB20A]/50 text-sm font-bold text-[#FCF9EE]"
                    >
                      <span>{sec}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#320C03] text-xs font-black text-[#FDD90C]">
                        {secCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSection(sec)}
                        className="text-[#FDF0C2]/60 hover:text-[#D10D1F]"
                        title="Remove section"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </section>

          <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Left: Add / Edit Item Form */}
            <form
              onSubmit={handleSaveItem}
              className="xl:col-span-5 rounded-3xl bg-[#320C03] border-2 border-[#FAB20A]/65 p-6 sm:p-7 space-y-5 h-fit shadow-xl"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-[#FAB20A]">
                    {editingItemId
                      ? "Edit Item"
                      : `3. Add Item to "${selectedMenu.name}"`}
                  </h2>
                  <p className="mt-0.5 text-sm text-[#FDF0C2]/80">
                    Synced live to all 4 table QR menus.
                  </p>
                </div>
                {editingItemId && (
                  <button
                    type="button"
                    onClick={resetItemForm}
                    className="px-3.5 py-2 rounded-xl bg-[#240701] border border-[#7E2107] text-sm font-bold text-[#FDF0C2] flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" />
                    Cancel
                  </button>
                )}
              </div>

              {/* Section / Category Radio Buttons (Replaces Dropdown) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-[#FDF0C2]">
                    Section / Category *
                  </label>
                  {availableSections.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCustomSectionMode((v) => !v)}
                      className="text-sm font-extrabold text-[#F632AB] hover:underline"
                    >
                      {customSectionMode
                        ? "Choose Existing Section"
                        : "+ Create New Section"}
                    </button>
                  )}
                </div>

                {!customSectionMode && availableSections.length > 0 ? (
                  <div
                    role="radiogroup"
                    aria-label="Select item section"
                    className="flex flex-wrap gap-2.5"
                  >
                    {availableSections.map((sec) => {
                      const active = itemSection === sec;
                      return (
                        <label
                          key={sec}
                          className={`cursor-pointer inline-flex items-center gap-2.5 px-4 py-3 rounded-xl border-2 text-sm font-extrabold transition select-none ${
                            active
                              ? "bg-[#FAB20A]/20 border-[#FDD90C] text-[#FDD90C] shadow-[0_0_16px_rgba(250,178,10,0.2)]"
                              : "bg-[#240701] border-[#7E2107] text-[#FDF0C2]/85 hover:border-[#FAB20A]/65"
                          }`}
                        >
                          <input
                            type="radio"
                            name="item-section-radio"
                            value={sec}
                            checked={active}
                            onChange={() => setItemSection(sec)}
                            className="sr-only"
                          />
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              active
                                ? "border-[#FDD90C]"
                                : "border-[#FDF0C2]/45"
                            }`}
                          >
                            {active && (
                              <span className="w-2 h-2 rounded-full bg-[#FDD90C]" />
                            )}
                          </span>
                          <span>{sec}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <input
                    type="text"
                    required
                    value={customSectionText}
                    onChange={(e) => setCustomSectionText(e.target.value)}
                    placeholder="e.g. Mini Waffles, Brownies, Milk Shakes"
                    className="w-full rounded-xl bg-[#240701] border border-[#F632AB]/75 focus:border-[#FAB20A] px-4 py-3.5 text-base font-semibold text-[#FCF9EE] outline-none"
                  />
                )}
              </div>

              {/* Item Name */}
              <div>
                <label className="block text-sm font-bold text-[#FDF0C2] mb-1.5">
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Triple Chocolate Waffle"
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3.5 text-base font-semibold text-[#FCF9EE] outline-none"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-bold text-[#FDF0C2] mb-1.5">
                  Short Description (Optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Crispy waffle with dark, milk & white chocolate"
                  maxLength={120}
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3 text-base text-[#FCF9EE] outline-none"
                />
              </div>

              {/* MULTIPLE IMAGES UPLOADER */}
              <div className="rounded-2xl bg-[#240701] border border-[#FAB20A]/45 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-extrabold text-[#FAB20A] flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4" />
                    Item Photos ({images.length}/{MAX_IMAGES})
                  </label>
                  <span className="text-xs font-bold text-[#FAE383]/85">
                    Auto-compressed ≤ 750 KB each
                  </span>
                </div>

                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImagesPick}
                  className="hidden"
                />

                <button
                  type="button"
                  disabled={uploadingImages || images.length >= MAX_IMAGES}
                  onClick={() => imageInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-xl bg-[#320C03] border-2 border-[#FAB20A]/75 text-sm font-extrabold text-[#FDD90C] flex items-center justify-center gap-2 hover:bg-[#FAB20A]/15 disabled:opacity-50 transition"
                >
                  {uploadingImages ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {imageProgressText || "Uploading photos..."}
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Select Multiple Photos (Up to {MAX_IMAGES - images.length}{" "}
                      left)
                    </>
                  )}
                </button>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={imageUrlDraft}
                    onChange={(e) => setImageUrlDraft(e.target.value)}
                    placeholder="Or paste https:// image URL"
                    className="flex-1 rounded-xl bg-[#320C03] border border-[#7E2107] focus:border-[#FAB20A] px-3.5 py-2 text-sm text-[#FCF9EE] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    disabled={
                      !imageUrlDraft.trim() || images.length >= MAX_IMAGES
                    }
                    className="px-3.5 py-2 rounded-xl bg-[#FAB20A] text-[#240701] text-xs font-black disabled:opacity-45"
                  >
                    Add
                  </button>
                </div>

                {imageCompressionLog && (
                  <p className="text-xs font-semibold text-emerald-300 bg-emerald-950/55 border border-emerald-500/45 rounded-xl px-3 py-2">
                    {imageCompressionLog}
                  </p>
                )}

                {images.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 pt-1">
                    {images.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className={`relative aspect-square rounded-xl overflow-hidden bg-[#140300] border-2 ${
                          idx === 0 ? "border-[#FDD90C]" : "border-[#7E2107]"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Photo ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />

                        {idx === 0 ? (
                          <span className="absolute bottom-0 inset-x-0 bg-[#FAB20A] text-[#240701] text-[9px] font-black text-center py-0.5">
                            COVER
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAsCoverImage(idx)}
                            className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-[#FDD90C] text-[9px] font-bold flex items-center gap-0.5"
                            title="Make cover photo"
                          >
                            <Star className="w-2.5 h-2.5" />
                            Cover
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center hover:bg-[#D10D1F]"
                          aria-label="Remove photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* MULTIPLE VIDEOS UPLOADER */}
              <div className="rounded-2xl bg-[#240701] border border-[#F632AB]/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-extrabold text-[#FF8FD6] flex items-center gap-1.5">
                    <Film className="w-4 h-4 text-[#F632AB]" />
                    Item Videos ({videos.length}/{MAX_VIDEOS})
                  </label>
                  <span className="text-xs font-bold text-[#F496BB]">
                    Any length • Up to {MAX_VIDEOS} videos
                  </span>
                </div>

                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  multiple
                  onChange={handleVideosPick}
                  className="hidden"
                />

                <button
                  type="button"
                  disabled={uploadingVideos || videos.length >= MAX_VIDEOS}
                  onClick={() => videoInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-xl bg-[#320C03] border-2 border-[#F632AB]/75 text-sm font-extrabold text-[#FF9BD9] flex items-center justify-center gap-2 hover:bg-[#F632AB]/15 disabled:opacity-50 transition"
                >
                  {uploadingVideos ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {videoProgressText || "Uploading videos..."}
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Select Multiple Videos (Up to {MAX_VIDEOS - videos.length}{" "}
                      left)
                    </>
                  )}
                </button>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={videoUrlDraft}
                    onChange={(e) => setVideoUrlDraft(e.target.value)}
                    placeholder="Or paste https:// MP4 video URL"
                    className="flex-1 rounded-xl bg-[#320C03] border border-[#7E2107] focus:border-[#F632AB] px-3.5 py-2 text-sm text-[#FCF9EE] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddVideoUrl}
                    disabled={
                      !videoUrlDraft.trim() || videos.length >= MAX_VIDEOS
                    }
                    className="px-3.5 py-2 rounded-xl bg-[#F632AB] text-[#FCF9EE] text-xs font-black disabled:opacity-45"
                  >
                    Add
                  </button>
                </div>

                {videoUploadLog && (
                  <p className="text-xs font-semibold text-emerald-300 bg-emerald-950/55 border border-emerald-500/45 rounded-xl px-3 py-2">
                    {videoUploadLog}
                  </p>
                )}

                {videos.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {videos.map((vid, idx) => (
                      <div
                        key={`${vid.url}-${idx}`}
                        className="rounded-xl bg-[#140300] border border-[#F632AB]/50 overflow-hidden"
                      >
                        <video
                          src={vid.url}
                          controls
                          preload="metadata"
                          playsInline
                          className="w-full h-32 object-cover bg-black"
                        />
                        <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#FCF9EE] truncate">
                              {vid.name || `Video ${idx + 1}`}
                            </p>
                            {vid.duration ? (
                              <p className="text-[11px] font-mono text-[#FAE383]">
                                Length: {formatDuration(vid.duration)}
                              </p>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setVideos((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="p-1.5 rounded-lg bg-[#320C03] border border-[#D10D1F]/70 text-[#D10D1F] shrink-0"
                            aria-label="Remove video"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Regular Price */}
              <div>
                <label className="block text-sm font-bold text-[#FDF0C2] mb-1.5">
                  Regular Price (₹) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 150"
                  className="w-full rounded-xl bg-[#240701] border border-[#FAB20A]/65 focus:border-[#FDD90C] px-4 py-3.5 text-lg font-black text-[#FDD90C] outline-none"
                />
              </div>

              {/* Highlightable Custom Offer Section */}
              <div
                className={`rounded-2xl border-2 transition-all duration-200 ${
                  enableCustomOffer
                    ? "bg-gradient-to-br from-[#470B2A] via-[#2F0819] to-[#240701] border-[#F632AB] shadow-[0_0_30px_rgba(246,50,171,0.32)] p-5 space-y-4"
                    : "bg-[#240701] border-[#7E2107] hover:border-[#F632AB]/60 p-4"
                }`}
              >
                <button
                  type="button"
                  onClick={handleToggleCustomOffer}
                  className="w-full flex items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition ${
                        enableCustomOffer
                          ? "bg-[#F632AB] text-[#FCF9EE] shadow-[0_0_16px_rgba(246,50,171,0.6)]"
                          : "bg-[#320C03] text-[#F632AB] border border-[#7E2107]"
                      }`}
                    >
                      <Tag className="w-5 h-5" />
                    </div>
                    <div>
                      <p
                        className={`text-base font-black ${
                          enableCustomOffer
                            ? "text-[#FF8FD6]"
                            : "text-[#FCF9EE]"
                        }`}
                      >
                        Provide Custom Offer
                      </p>
                      <p className="text-xs text-[#FDF0C2]/75">
                        {enableCustomOffer
                          ? "Custom Offer active — set offer price & optional timing"
                          : "Click to highlight & add a special discount price"}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`w-14 h-8 rounded-full p-1 flex items-center transition shrink-0 ${
                      enableCustomOffer
                        ? "bg-[#F632AB] justify-end"
                        : "bg-[#320C03] border border-[#7E2107] justify-start"
                    }`}
                  >
                    <span className="w-6 h-6 rounded-full bg-[#FCF9EE] shadow" />
                  </span>
                </button>

                {enableCustomOffer && (
                  <div className="pt-3 border-t border-[#F632AB]/40 space-y-4">
                    <div>
                      <label className="block text-sm font-bold text-[#FF9BD9] mb-1.5">
                        Offer Price (₹) *
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={offerPrice}
                        onChange={(e) => setOfferPrice(e.target.value)}
                        placeholder="e.g. 119"
                        className="w-full rounded-xl bg-[#1A040F] border-2 border-[#F632AB]/75 focus:border-[#FDD90C] px-4 py-3.5 text-lg font-black text-[#FDD90C] outline-none"
                      />
                    </div>

                    {offerPreview && (
                      <div className="rounded-xl bg-[#F632AB]/25 border border-[#F632AB] px-4 py-2.5 text-sm font-extrabold text-[#FCF9EE]">
                        Customer saves ₹{offerPreview.save} ({offerPreview.pct}%
                        OFF)
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-[#FAE383] flex items-center gap-1.5">
                          <Clock className="w-4 h-4" />
                          Offer Schedule (Optional — Not Mandatory)
                        </p>
                        {(offerStart || offerEnd) && (
                          <button
                            type="button"
                            onClick={() => {
                              setOfferStart("");
                              setOfferEnd("");
                            }}
                            className="text-xs font-bold text-[#FF9BD9] hover:underline"
                          >
                            Clear Times
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#FDF0C2]/85 mb-1">
                            Offer Start (Optional)
                          </label>
                          <input
                            type="datetime-local"
                            value={offerStart}
                            onChange={(e) => setOfferStart(e.target.value)}
                            className="w-full rounded-xl bg-[#1A040F] border border-[#F632AB]/50 focus:border-[#FAB20A] px-3 py-2.5 text-sm text-[#FCF9EE] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#FDF0C2]/85 mb-1">
                            Offer End (Optional)
                          </label>
                          <input
                            type="datetime-local"
                            value={offerEnd}
                            onChange={(e) => setOfferEnd(e.target.value)}
                            className="w-full rounded-xl bg-[#1A040F] border border-[#F632AB]/50 focus:border-[#FAB20A] px-3 py-2.5 text-sm text-[#FCF9EE] outline-none"
                          />
                        </div>
                      </div>

                      <p className="text-xs text-[#FDF0C2]/75">
                        Leave both dates blank to keep the offer live until you
                        turn it off manually.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <label className="flex items-center justify-between rounded-xl bg-[#240701] border border-[#7E2107] px-4 py-3.5 cursor-pointer">
                <span className="text-sm sm:text-base font-bold text-[#FCF9EE]">
                  Available for Ordering
                </span>
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="w-5 h-5 accent-[#FAB20A]"
                />
              </label>

              {error && (
                <div className="rounded-xl bg-[#D10D1F]/25 border-2 border-[#D10D1F] p-3.5 text-sm font-bold text-[#FCF9EE]">
                  {error}
                </div>
              )}

              {feedback && (
                <div className="rounded-xl bg-emerald-950/65 border-2 border-emerald-500/60 p-3.5 flex items-center gap-2.5 text-sm font-bold text-emerald-300">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={savingItem || uploadingImages || uploadingVideos}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#FFE033] via-[#FAB20A] to-[#E5830F] text-[#240701] font-black text-base flex items-center justify-center gap-2 shadow-xl active:scale-[0.98] disabled:opacity-55 transition"
              >
                <Plus className="w-5 h-5" />
                {savingItem
                  ? "Saving..."
                  : editingItemId
                  ? "Save Item Changes"
                  : `Add Item to ${selectedMenu.name}`}
              </button>
            </form>

            {/* Right: Selected Menu Sections & Items */}
            <div className="xl:col-span-7 space-y-4">
              <div className="rounded-3xl bg-[#320C03] border border-[#7E2107] p-4 space-y-3">
                <div className="relative">
                  <Search className="w-5 h-5 text-[#FAB20A] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={`Search ${menuProducts.length} items inside ${selectedMenu.name}...`}
                    className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] pl-12 pr-4 py-3 text-base text-[#FCF9EE] outline-none"
                  />
                </div>

                {availableSections.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    <button
                      type="button"
                      onClick={() => setSectionFilter("ALL")}
                      className={`shrink-0 px-4 py-2 rounded-xl text-sm font-extrabold border ${
                        sectionFilter === "ALL"
                          ? "bg-[#FAB20A] text-[#240701] border-[#FDD90C]"
                          : "bg-[#240701] text-[#FDF0C2] border-[#7E2107]"
                      }`}
                    >
                      All Sections ({menuProducts.length})
                    </button>
                    {availableSections.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setSectionFilter(sec)}
                        className={`shrink-0 px-4 py-2 rounded-xl text-sm font-extrabold border ${
                          sectionFilter === sec
                            ? "bg-[#F632AB] text-[#FCF9EE] border-[#F496BB]"
                            : "bg-[#240701] text-[#FDF0C2] border-[#7E2107]"
                        }`}
                      >
                        {sec}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {groupedItems.length === 0 ? (
                <div className="rounded-3xl bg-[#320C03] border border-[#7E2107] p-12 text-center space-y-2">
                  <p className="text-lg font-extrabold text-[#FAB20A]">
                    No items in &ldquo;{selectedMenu.name}&rdquo; yet
                  </p>
                  <p className="text-sm text-[#FDF0C2]/80">
                    Add your first section and item using the form on the left.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {groupedItems.map(([sectionName, secItems]) => (
                    <div
                      key={sectionName}
                      className="rounded-3xl bg-[#2B0801] border-2 border-[#F5CA49]/45 overflow-hidden"
                    >
                      <div className="px-5 py-3.5 bg-gradient-to-r from-[#FAB20A]/25 to-[#320C03] border-b border-[#7E2107] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-5 h-5 text-[#FAB20A]" />
                          <h4 className="text-base font-black uppercase tracking-wider text-[#FDD90C]">
                            {sectionName}
                          </h4>
                          <span className="text-sm font-bold text-[#FDF0C2]/80">
                            ({secItems.length})
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => preselectSectionForAdd(sectionName)}
                          className="px-3.5 py-2 rounded-xl bg-[#240701] border border-[#FAB20A]/70 text-xs sm:text-sm font-extrabold text-[#FAB20A] flex items-center gap-1.5 hover:bg-[#FAB20A] hover:text-[#240701]"
                        >
                          <Plus className="w-4 h-4" />
                          Add Item Here
                        </button>
                      </div>

                      {secItems.length === 0 ? (
                        <p className="px-5 py-6 text-sm text-[#FDF0C2]/70 italic">
                          No items in this section yet. Click &ldquo;Add Item
                          Here&rdquo; to add one.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#7E2107]/55 p-4 space-y-3.5">
                          {secItems.map((item) => {
                            const pricing = getProductPricing(item);
                            const itemImgs = getItemImages(item);
                            const vidCount = item.videos?.length || 0;

                            return (
                              <div
                                key={item.id}
                                className={`pt-3.5 first:pt-0 flex items-center gap-4 ${
                                  !item.isAvailable ? "opacity-60" : ""
                                }`}
                              >
                                <div className="relative w-20 h-20 rounded-2xl bg-[#240701] border border-[#7E2107] overflow-hidden flex items-center justify-center shrink-0">
                                  {itemImgs[0] ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={itemImgs[0]}
                                      alt={item.name}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <ImageIcon className="w-7 h-7 text-[#FAB20A]/40" />
                                  )}
                                  {(itemImgs.length > 1 || vidCount > 0) && (
                                    <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[#FDD90C] text-[10px] font-black text-center py-0.5">
                                      {itemImgs.length}P • {vidCount}V
                                    </span>
                                  )}
                                </div>

                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-base sm:text-lg font-extrabold text-[#FCF9EE] truncate">
                                      {item.name}
                                    </p>
                                    {!item.isAvailable && (
                                      <span className="px-2 py-0.5 rounded bg-[#D10D1F]/30 border border-[#D10D1F] text-xs font-black text-red-200">
                                        SOLD OUT
                                      </span>
                                    )}
                                  </div>

                                  {item.description && (
                                    <p className="mt-0.5 text-xs sm:text-sm text-[#FDF0C2]/75 line-clamp-1">
                                      {item.description}
                                    </p>
                                  )}

                                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                                    {pricing.hasActiveOffer ? (
                                      <>
                                        <span className="text-lg font-black text-[#FDD90C]">
                                          ₹{pricing.effectivePrice}
                                        </span>
                                        <span className="text-sm line-through text-[#FDF0C2]/55 font-semibold">
                                          ₹{item.price}
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-full bg-[#F632AB] text-[#FCF9EE] text-xs font-black">
                                          OFFER • {pricing.discountPercent}% OFF
                                        </span>
                                        {pricing.timeLeftLabel && (
                                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#F496BB]">
                                            <Clock className="w-3.5 h-3.5" />
                                            {pricing.timeLeftLabel}
                                          </span>
                                        )}
                                      </>
                                    ) : (
                                      <>
                                        <span className="text-lg font-black text-[#FDD90C]">
                                          ₹{item.price}
                                        </span>
                                        {pricing.offerStatus === "UPCOMING" && (
                                          <span className="px-2.5 py-0.5 rounded-full bg-[#FAB20A]/20 border border-[#FAB20A] text-xs font-bold text-[#FDD90C]">
                                            Offer ₹{item.offerPrice} Upcoming
                                          </span>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => startEditItem(item)}
                                    className="p-2.5 rounded-xl bg-[#240701] border border-[#FAB20A]/65 text-[#FAB20A] hover:bg-[#FAB20A] hover:text-[#240701]"
                                    title="Edit item"
                                  >
                                    <Edit3 className="w-5 h-5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleProductAvailability(
                                        item.id,
                                        !item.isAvailable
                                      )
                                    }
                                    className="p-2.5 rounded-xl bg-[#240701] border border-[#7E2107] text-[#FDF0C2] hover:border-[#FAB20A]"
                                    title={
                                      item.isAvailable
                                        ? "Mark Sold Out"
                                        : "Mark Available"
                                    }
                                  >
                                    <Power className="w-5 h-5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteProduct(item.id)}
                                    className="p-2.5 rounded-xl bg-[#240701] border border-[#D10D1F]/70 text-[#D10D1F] hover:bg-[#D10D1F]/20"
                                    title="Delete item"
                                  >
                                    <Trash2 className="w-5 h-5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
