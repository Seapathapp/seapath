import { useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Camera, Check, Upload, Loader2, X } from "lucide-react";

const PREMADE_AVATARS = [
  { src: "/avatars/captain.png", label: "Captain" },
  { src: "/avatars/sailor.png", label: "Sailor" },
  { src: "/avatars/helm.png", label: "Helm" },
  { src: "/avatars/anchor.png", label: "Anchor" },
  { src: "/avatars/compass.png", label: "Compass" },
  { src: "/avatars/yacht.png", label: "Yacht" },
  { src: "/avatars/lighthouse.png", label: "Lighthouse" },
  { src: "/avatars/lifebuoy.png", label: "Lifebuoy" },
];

const MAX_SIZE = 256;

function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(MAX_SIZE / img.width, MAX_SIZE / img.height, 1);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not supported"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

interface AvatarPickerProps {
  value: string | null;
  onChange: (value: string | null) => void;
  size?: "sm" | "lg";
  compact?: boolean;
}

export function AvatarPicker({ value, onChange, size = "sm", compact = false }: AvatarPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarSize = size === "lg" ? "h-24 w-24" : "h-16 w-16";
  const gridItemSize = size === "lg" ? "h-14 w-14" : "h-12 w-12";

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    try {
      setUploading(true);
      const dataUrl = await resizeImage(file);
      onChange(dataUrl);
      setIsOpen(false);
    } catch {
      console.error("Failed to process image");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  if (compact) {
    return (
      <div className="space-y-4">
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileSelect} />

        {/* Large centered avatar target */}
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="relative group focus:outline-none"
            disabled={uploading}
            aria-label={value ? "Change profile photo" : "Upload profile photo"}
          >
            <div
              className={`h-24 w-24 rounded-full overflow-hidden flex items-center justify-center transition-all ${
                value
                  ? "ring-2 ring-blue-500/30 ring-offset-2"
                  : "border-2 border-dashed border-[#cbd5e1] bg-[#f8fafc] hover:border-blue-400 hover:bg-blue-50/50"
              }`}
            >
              {value ? (
                <img src={value} alt="Profile" className="w-full h-full object-cover" />
              ) : uploading ? (
                <Loader2 className="h-7 w-7 text-[#94a3b8] animate-spin" />
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <Camera className="h-7 w-7 text-[#94a3b8] group-hover:text-blue-400 transition-colors" />
                  <span className="text-[10px] font-semibold text-[#94a3b8] group-hover:text-blue-400 transition-colors uppercase tracking-wider">
                    Upload
                  </span>
                </div>
              )}
            </div>

            {/* Edit overlay on photo */}
            {value && !uploading && (
              <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera className="h-6 w-6 text-white" />
              </div>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="text-[13px] font-semibold text-[#1d4ed8] hover:text-[#0891b2] transition-colors disabled:opacity-50"
            >
              {uploading ? "Processing…" : value ? "Upload a different photo" : "Upload a photo"}
            </button>
            {value && (
              <>
                <span className="text-[#e2e8f0]">·</span>
                <button
                  type="button"
                  onClick={() => onChange(null)}
                  className="text-[13px] font-medium text-[#94a3b8] hover:text-red-400 transition-colors flex items-center gap-1"
                >
                  <X className="h-3 w-3" /> Remove
                </button>
              </>
            )}
          </div>
        </div>

        {/* Divider */}
        <div className="relative flex items-center gap-3">
          <div className="flex-1 border-t border-[#e2e8f0]" />
          <span className="text-[11px] font-medium text-[#94a3b8] uppercase tracking-wider">or pick an icon</span>
          <div className="flex-1 border-t border-[#e2e8f0]" />
        </div>

        {/* Preset avatar grid */}
        <div className="grid grid-cols-4 gap-2">
          {PREMADE_AVATARS.map((avatar) => (
            <button
              key={avatar.src}
              type="button"
              title={avatar.label}
              className={`relative h-14 w-full rounded-xl overflow-hidden border-2 transition-all hover:scale-105 ${
                value === avatar.src
                  ? "border-blue-500 ring-2 ring-blue-500/20"
                  : "border-[#e2e8f0] hover:border-blue-300"
              }`}
              onClick={() => onChange(avatar.src)}
            >
              <img src={avatar.src} alt={avatar.label} className="w-full h-full object-cover" />
              {value === avatar.src && (
                <div className="absolute inset-0 bg-blue-500/20 flex items-center justify-center">
                  <div className="h-5 w-5 rounded-full bg-blue-500 flex items-center justify-center">
                    <Check className="h-3 w-3 text-white" />
                  </div>
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col items-center gap-2">
        <div className="relative group cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
          <Avatar className={`${avatarSize} border-2 border-primary/20`}>
            {value && <AvatarImage src={value} alt="Profile" />}
            <AvatarFallback className="bg-primary/10 text-primary">
              <Camera className="h-6 w-6" />
            </AvatarFallback>
          </Avatar>
          <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <Camera className="h-5 w-5 text-white" />
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-xs"
          onClick={() => setIsOpen(!isOpen)}
        >
          {value ? "Change avatar" : "Choose avatar"}
        </Button>
      </div>

      {isOpen && (
        <div className="p-3 border rounded-lg bg-card space-y-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileSelect}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full gap-2"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {uploading ? "Processing..." : "Upload photo"}
          </Button>

          <div className="relative flex items-center gap-2">
            <div className="flex-1 border-t" />
            <span className="text-xs text-muted-foreground">or pick an icon</span>
            <div className="flex-1 border-t" />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {PREMADE_AVATARS.map((avatar) => (
              <button
                key={avatar.src}
                type="button"
                className={`relative ${gridItemSize} rounded-full overflow-hidden border-2 transition-all hover:scale-105 ${
                  value === avatar.src
                    ? "border-primary ring-2 ring-primary/30"
                    : "border-transparent hover:border-primary/50"
                }`}
                onClick={() => {
                  onChange(avatar.src);
                  setIsOpen(false);
                }}
                title={avatar.label}
              >
                <img src={avatar.src} alt={avatar.label} className="w-full h-full object-cover" />
                {value === avatar.src && (
                  <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                    <Check className="h-4 w-4 text-primary" />
                  </div>
                )}
              </button>
            ))}
          </div>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full text-xs text-muted-foreground"
              onClick={() => {
                onChange(null);
                setIsOpen(false);
              }}
            >
              Remove avatar
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
