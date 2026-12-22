import React, { useRef } from "react";
import { Camera, User, Trash2, Sparkles, Check } from "lucide-react";

interface ProfileAvatarProps {
  avatarUrl?: string;
  name?: string;
  size?: "sm" | "md" | "lg" | "xl";
  editable?: boolean;
  onAvatarChange?: (newAvatarUrl: string) => void;
  className?: string;
  onClick?: () => void;
}

// Curated preset fitness avatar SVG options (Data URLs)
export const PRESET_AVATARS = [
  {
    id: "gymbro-blue",
    name: "Blue Bro",
    bg: "bg-blue-600",
    url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80"
  },
  {
    id: "gymbro-beast",
    name: "Beast Mode",
    bg: "bg-emerald-600",
    url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80"
  },
  {
    id: "gymbro-athletic",
    name: "Powerlifter",
    bg: "bg-purple-600",
    url: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=250&q=80"
  },
  {
    id: "gymbro-champion",
    name: "Champion",
    bg: "bg-amber-600",
    url: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=250&q=80"
  }
];

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  avatarUrl,
  name = "User",
  size = "md",
  editable = false,
  onAvatarChange,
  className = "",
  onClick
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Size styling mapping
  const sizeClasses = {
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-16 w-16 text-xl",
    xl: "h-24 w-24 text-3xl"
  };

  const badgeSizeClasses = {
    sm: "h-3.5 w-3.5 p-0.5",
    md: "h-4 w-4 p-0.5",
    lg: "h-6 w-6 p-1",
    xl: "h-8 w-8 p-1.5"
  };

  // Helper to compress uploaded image via canvas
  const compressAndProcessImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 250;
        const MAX_HEIGHT = 250;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          // Export as compressed JPG data URL (~40-70KB)
          const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
          if (onAvatarChange) {
            onAvatarChange(dataUrl);
          }
        }
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      compressAndProcessImage(e.target.files[0]);
    }
  };

  const handleRemoveAvatar = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onAvatarChange) {
      onAvatarChange("");
    }
  };

  const getInitials = (str: string) => {
    if (!str.trim()) return "G";
    const parts = str.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return str.slice(0, 2).toUpperCase();
  };

  return (
    <div className={`relative inline-block shrink-0 ${className}`}>
      <div
        onClick={() => {
          if (onClick) {
            onClick();
          } else if (editable) {
            fileInputRef.current?.click();
          }
        }}
        className={`relative rounded-full overflow-hidden flex items-center justify-center font-extrabold text-white shadow-md transition-all ${
          sizeClasses[size]
        } ${editable || onClick ? "cursor-pointer hover:opacity-90 ring-2 ring-offset-2 ring-blue-500/50" : ""} ${
          !avatarUrl ? "bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900 border border-white/20" : ""
        }`}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={`${name}'s profile avatar`}
            className="w-full h-full object-cover"
            onError={(e) => {
              // Fallback if image load fails
              (e.target as HTMLElement).style.display = "none";
            }}
          />
        ) : (
          <span>{getInitials(name)}</span>
        )}

        {/* Overlay hover effect when editable */}
        {editable && (
          <div className="absolute inset-0 bg-slate-950/40 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center text-white">
            <Camera className={size === "xl" ? "h-7 w-7" : size === "lg" ? "h-5 w-5" : "h-3.5 w-3.5"} />
          </div>
        )}
      </div>

      {/* Hidden file input */}
      {editable && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
      )}

      {/* Editable badges / buttons */}
      {editable && (
        <div className="absolute -bottom-1 -right-1 flex gap-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`bg-blue-600 hover:bg-blue-700 text-white rounded-full flex items-center justify-center shadow-lg border border-white transition-transform active:scale-95 ${badgeSizeClasses[size]}`}
            title="Upload Profile Picture"
          >
            <Camera className="w-full h-full" />
          </button>
          {avatarUrl && (
            <button
              type="button"
              onClick={handleRemoveAvatar}
              className={`bg-rose-600 hover:bg-rose-700 text-white rounded-full flex items-center justify-center shadow-lg border border-white transition-transform active:scale-95 ${badgeSizeClasses[size]}`}
              title="Remove Picture"
            >
              <Trash2 className="w-full h-full" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
