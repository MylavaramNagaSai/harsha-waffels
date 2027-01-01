"use client";

import { useState } from "react";
import { X, ChevronLeft, ChevronRight, ImageIcon, Film } from "lucide-react";
import { MenuItem } from "@/types";
import { getItemImages } from "@/lib/orders";
import { formatDuration } from "@/lib/imageCompress";

interface ItemMediaModalProps {
  item: MenuItem | null;
  initialTab?: "photos" | "videos";
  onClose: () => void;
}

export default function ItemMediaModal({
  item,
  initialTab,
  onClose,
}: ItemMediaModalProps) {
  const images = item ? getItemImages(item) : [];
  const videos = item?.videos || [];

  const defaultTab: "photos" | "videos" =
    initialTab === "videos" && videos.length > 0
      ? "videos"
      : images.length > 0
      ? "photos"
      : "videos";

  const [tab, setTab] = useState<"photos" | "videos">(defaultTab);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [videoIdx, setVideoIdx] = useState(0);

  if (!item) return null;

  const activeTab =
    tab === "photos" && images.length > 0
      ? "photos"
      : videos.length > 0
      ? "videos"
      : "photos";

  const safePhotoIdx = Math.min(photoIdx, Math.max(0, images.length - 1));
  const safeVideoIdx = Math.min(videoIdx, Math.max(0, videos.length - 1));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[#240701] border-2 border-[#FAB20A] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#320C03] border-b border-[#7E2107] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-[#FAB20A] truncate">
              {item.name}
            </h3>
            <p className="text-[11px] text-[#FDF0C2]/75">{item.category}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#240701] border border-[#FAB20A]/50 flex items-center justify-center text-[#FCF9EE]"
            aria-label="Close gallery"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Photos / Videos Switcher */}
        {images.length > 0 && videos.length > 0 && (
          <div className="px-4 pt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTab("photos")}
              className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border ${
                activeTab === "photos"
                  ? "bg-[#FAB20A] text-[#240701] border-[#FDD90C]"
                  : "bg-[#320C03] text-[#FDF0C2] border-[#7E2107]"
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Photos ({images.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("videos")}
              className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border ${
                activeTab === "videos"
                  ? "bg-[#F632AB] text-[#FCF9EE] border-[#F496BB]"
                  : "bg-[#320C03] text-[#FDF0C2] border-[#7E2107]"
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              Videos ({videos.length})
            </button>
          </div>
        )}

        {/* Main Media Stage */}
        <div className="p-4 space-y-3">
          {activeTab === "photos" && images.length > 0 ? (
            <>
              <div className="relative aspect-square rounded-2xl overflow-hidden bg-black border border-[#7E2107]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={images[safePhotoIdx]}
                  alt={`${item.name} ${safePhotoIdx + 1}`}
                  className="w-full h-full object-contain"
                />
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoIdx(
                          (safePhotoIdx - 1 + images.length) % images.length
                        )
                      }
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/70 text-[#FDD90C] flex items-center justify-center"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoIdx((safePhotoIdx + 1) % images.length)
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/70 text-[#FDD90C] flex items-center justify-center"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <span className="absolute bottom-2 right-2 px-2.5 py-0.5 rounded-full bg-black/75 text-[11px] font-bold text-[#FDD90C]">
                      {safePhotoIdx + 1} / {images.length}
                    </span>
                  </>
                )}
              </div>

              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {images.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPhotoIdx(idx)}
                      className={`w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 ${
                        idx === safePhotoIdx
                          ? "border-[#FDD90C]"
                          : "border-[#7E2107] opacity-65"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Thumb ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : videos.length > 0 ? (
            <>
              <div className="rounded-2xl overflow-hidden bg-black border border-[#F632AB]/60">
                <video
                  key={videos[safeVideoIdx].url}
                  src={videos[safeVideoIdx].url}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="w-full max-h-[360px] bg-black"
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#FDF0C2]">
                <span className="font-bold truncate">
                  {videos[safeVideoIdx].name || `Video ${safeVideoIdx + 1}`}
                </span>
                {videos[safeVideoIdx].duration ? (
                  <span className="font-mono text-[#FAE383] shrink-0">
                    {formatDuration(videos[safeVideoIdx].duration)}
                  </span>
                ) : null}
              </div>

              {videos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {videos.map((v, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setVideoIdx(idx)}
                      className={`shrink-0 px-3 py-2 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 ${
                        idx === safeVideoIdx
                          ? "bg-[#F632AB] text-[#FCF9EE] border-[#F496BB]"
                          : "bg-[#320C03] text-[#FDF0C2] border-[#7E2107]"
                      }`}
                    >
                      <Film className="w-3.5 h-3.5" />
                      Video {idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
