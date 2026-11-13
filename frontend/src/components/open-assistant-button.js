"use client";

import { useRouter } from "next/navigation";

export default function OpenAssistantButton({ className = "", children, ...props }) {
  const router = useRouter();
  const handleClick = (e) => {
    if (!window.matchMedia("(min-width: 40rem)").matches) {
      router.push("/bantuan");
      return;
    }
    window.dispatchEvent(
      new CustomEvent('open-assistant', { detail: { source: e.currentTarget } })
    );
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex items-center justify-center transition-colors cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
