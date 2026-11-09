"use client";

export default function OpenAssistantButton({ className = "", children, ...props }) {
  const handleClick = (e) => {
    window.dispatchEvent(
      new CustomEvent('open-assistant', { detail: { source: e.currentTarget } })
    );
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={className}
      {...props}
    >
      {children}
    </button>
  );
}

