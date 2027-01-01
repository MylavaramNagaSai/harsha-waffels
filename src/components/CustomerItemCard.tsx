"use client";

import { useRef, useState } from "react";
import {
  Plus,
  Minus,
  Star,
  ChevronDown,
  ChevronUp,
  Clock,
  Tag,
  Play,
  ChevronRight,
} from "lucide-react";
import { ItemReview, MenuItem } from "@/types";
import { getItemImages, getProductPricing } from "@/lib/orders";

interface CustomerItemCardProps {
  item: MenuItem;
  qty: number;
  now: number;
  itemReviews: ItemReview[];
  isReviewsExpanded: boolean;
  onToggleReviews: () => void;
  onUpdateCart: (item: MenuItem, delta: number) => void;
  onOpenMedia: (item: MenuItem, tab: "photos" | "videos") => void;
}

export default function CustomerItemCard({
  item,
  qty,
  now,
  itemReviews,
  isReviewsExpanded,
  onToggleReviews,
  onUpdateCart,
  onOpenMedia,
}: CustomerItemCardProps) {
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  const soldOut = !item.isAvailable;
  const pricing = getProductPricing(item, now);
  const images = getItemImages(item);
  const videoCount = item.videos?.length || 0;

  const avgRating =
    itemReviews.length > 0
      ? (
          itemReviews.reduce((s, r) => s + r.rating, 0) / itemReviews.length
        ).toFixed(1)
      : null;

  const handleScroll = () => {
    const el = sliderRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeSlide) setActiveSlide(idx);
  };

  const scrollToSlide = (idx: number) => {
    const el = sliderRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.clientWidth, behavior: "smooth" });
  };

  return (
    <article
      className={`rounded-2xl bg-[#240701] border border-[#7E2107]/85 overflow-hidden shadow-md ${
        soldOut ? "opacity-55" : ""
      }`}
    >
      {/* BIG FULL-WIDTH SWIPEABLE IMAGE CAROUSEL */}
      {images.length > 0 && (
        <div className="relative w-full bg-[#140300]">
          <div
            ref={sliderRef}
            onScroll={handleScroll}
            className="flex w-full overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
          >
            {images.map((src, idx) => (
              <div
                key={`${src}-${idx}`}
                onClick={() => onOpenMedia(item, "photos")}
                className="relative w-full shrink-0 snap-center aspect-[4/3] bg-[#140300] cursor-pointer"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={`${item.name} ${idx + 1}`}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>

          {/* Top-Left Offer Badge */}
          {pricing.hasActiveOffer && (
            <span className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#F632AB] text-[#FCF9EE] text-[11px] font-black shadow-lg">
              {pricing.discountPercent}% OFF
            </span>
          )}

          {/* Top-Right Slide Counter + Swipe Cue */}
          {images.length > 1 && (
            <div className="pointer-events-none absolute top-3 right-3 flex items-center gap-1.5">
              {activeSlide === 0 && (
                <span className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-xs text-[10px] font-extrabold text-[#FCF9EE] border border-white/15">
                  Swipe
                  <ChevronRight className="w-3 h-3 text-[#FDD90C]" />
                </span>
              )}
              <span className="px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-xs text-[11px] font-extrabold text-[#FDD90C]">
                {activeSlide + 1} / {images.length}
              </span>
            </div>
          )}

          {/* Bottom-Left Simple Video Button (only if video exists) */}
          {videoCount > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenMedia(item, "videos");
              }}
              className="absolute bottom-3 left-3 px-3.5 py-1.5 rounded-full bg-black/80 hover:bg-[#F632AB] border border-[#F632AB]/80 text-[#FCF9EE] text-xs font-extrabold flex items-center gap-1.5 shadow-lg active:scale-95 transition backdrop-blur-xs"
            >
              <Play className="w-3.5 h-3.5 fill-[#FDD90C] text-[#FDD90C]" />
              {videoCount === 1 ? "Watch Video" : `Watch Videos (${videoCount})`}
            </button>
          )}

          {/* Bottom-Center Pagination Dots */}
          {images.length > 1 && (
            <div className="absolute bottom-3 right-3 flex items-center gap-1.5 px-2 py-1 rounded-full bg-black/60 backdrop-blur-xs">
              {images.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    scrollToSlide(idx);
                  }}
                  aria-label={`View image ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === activeSlide
                      ? "w-4 bg-[#FDD90C]"
                      : "w-1.5 bg-white/45"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ITEM DETAILS & ADD BUTTON */}
      <div className="p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-extrabold text-[#FCF9EE] leading-snug">
              {item.name}
            </h3>
            {item.description && (
              <p className="mt-0.5 text-xs text-[#FDF0C2]/75 leading-relaxed">
                {item.description}
              </p>
            )}
          </div>

          <div className="shrink-0">
            {soldOut ? (
              <span className="inline-block px-3 py-1.5 rounded-xl bg-[#D10D1F]/25 border border-[#D10D1F] text-[11px] font-extrabold text-[#FCF9EE]">
                SOLD OUT
              </span>
            ) : qty === 0 ? (
              <button
                type="button"
                onClick={() => onUpdateCart(item, 1)}
                className="h-9 px-4 rounded-xl bg-[#421206] border border-[#FAB20A]/85 text-[#FAB20A] text-xs font-black active:scale-95 transition flex items-center gap-1 hover:bg-[#FAB20A] hover:text-[#240701]"
              >
                ADD
                <Plus className="w-4 h-4" />
              </button>
            ) : (
              <div className="h-9 flex items-center rounded-xl bg-[#FAB20A] text-[#240701] font-extrabold shadow">
                <button
                  type="button"
                  onClick={() => onUpdateCart(item, -1)}
                  className="w-8 h-9 flex items-center justify-center active:scale-90"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-6 text-center text-sm font-black">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateCart(item, 1)}
                  className="w-8 h-9 flex items-center justify-center active:scale-90"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Price + Offer + Standalone Video Button (if item has videos but no photos) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-black text-[#FDD90C]">
              ₹{pricing.effectivePrice}
            </span>

            {pricing.hasActiveOffer && (
              <>
                <span className="text-xs line-through text-[#FDF0C2]/50 font-semibold">
                  ₹{item.price}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F632AB]/25 border border-[#F632AB] text-[10px] font-extrabold text-[#FF9BD9]">
                  <Tag className="w-2.5 h-2.5" />
                  SAVE ₹{pricing.discountAmount}
                </span>
                {pricing.timeLeftLabel && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#FAE383]">
                    <Clock className="w-2.5 h-2.5" />
                    {pricing.timeLeftLabel}
                  </span>
                )}
              </>
            )}
          </div>

          {images.length === 0 && videoCount > 0 && (
            <button
              type="button"
              onClick={() => onOpenMedia(item, "videos")}
              className="px-3 py-1.5 rounded-full bg-[#3B1004] border border-[#F632AB]/75 text-[#FCF9EE] text-xs font-extrabold flex items-center gap-1.5 active:scale-95 transition"
            >
              <Play className="w-3.5 h-3.5 fill-[#FDD90C] text-[#FDD90C]" />
              {videoCount === 1 ? "Watch Video" : `Videos (${videoCount})`}
            </button>
          )}
        </div>

        {/* Reviews */}
        {itemReviews.length > 0 && (
          <div className="pt-1 border-t border-[#7E2107]/45">
            <button
              type="button"
              onClick={onToggleReviews}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FAE383] bg-[#3B1004] border border-[#7E2107] px-2.5 py-1 rounded-lg"
            >
              <Star className="w-3 h-3 fill-[#FDD90C] text-[#FDD90C]" />
              <span>{avgRating}</span>
              <span className="text-[#FDF0C2]/65">
                ({itemReviews.length}{" "}
                {itemReviews.length === 1 ? "review" : "reviews"})
              </span>
              {isReviewsExpanded ? (
                <ChevronUp className="w-3 h-3 text-[#FAB20A]" />
              ) : (
                <ChevronDown className="w-3 h-3 text-[#FAB20A]" />
              )}
            </button>

            {!isReviewsExpanded && itemReviews[0].comment && (
              <p className="mt-1 text-[11px] text-[#FDF0C2]/70 italic line-clamp-1">
                &ldquo;{itemReviews[0].comment}&rdquo; —{" "}
                {itemReviews[0].customerName}
              </p>
            )}

            {isReviewsExpanded && (
              <div className="mt-2 space-y-1.5 rounded-xl bg-[#1A0400] border border-[#7E2107] p-2.5">
                {itemReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="text-[11px] border-b border-[#7E2107]/40 last:border-0 pb-1.5 last:pb-0"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#FCF9EE]">
                        {rev.customerName}
                      </span>
                      <span className="flex items-center gap-0.5">
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star
                            key={i}
                            className="w-2.5 h-2.5 fill-[#FDD90C] text-[#FDD90C]"
                          />
                        ))}
                      </span>
                    </div>
                    {rev.comment && (
                      <p className="text-[#FDF0C2]/80 mt-0.5">{rev.comment}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
