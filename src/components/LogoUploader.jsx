// ===================== LogoUploader.jsx =====================
import { useRef } from "react";

export default function LogoUploader({ value, onChange }) {
  const fileInputRef = useRef();

  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => onChange(reader.result); // FULL BASE64
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    onChange("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-2">
      <label className="text-xs font-medium text-muted">კომპანიის ლოგო</label>

      <div className="flex items-center gap-4">
        {/* LOGO PREVIEW */}
        <div className="relative">
          {value ? (
            <div className="relative group">
              <img
                src={value}
                alt="logo"
                width="96"
                height="96"
                loading="lazy"
                decoding="async"
                className="
                  w-24 h-24 object-contain rounded-xl border border-subtle 
                  bg-white shadow-md
                "
              />

              {/* REMOVE BUTTON */}
              <button
                onClick={removeLogo}
                className="
                  absolute -top-2 -right-2 
                  h-6 w-6 flex items-center justify-center 
                  rounded-full text-xs font-bold 
                  bg-red-500 text-white shadow-lg
                  hover:bg-red-600 transition
                "
              >
                ✕
              </button>
            </div>
          ) : (
            <div
              className="
                w-24 h-24 rounded-xl border border-dashed border-subtle 
                bg-background/40 flex items-center justify-center
                text-muted text-xs
              "
            >
              No Logo
            </div>
          )}
        </div>

        {/* INPUT */}
        <div className="flex flex-col justify-center">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png, image/jpeg"
            onChange={handleUpload}
            className="text-xs text-muted"
          />
        </div>
      </div>
    </div>
  );
}
