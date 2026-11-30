"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";

export interface SlideTabItem {
  label: string;
  href?: string;
}

interface CursorPosition {
  left: number;
  width: number;
  opacity: number;
}

interface SlideTabsProps {
  items?: SlideTabItem[];
  activeIndex?: number;
  onSelect?: (index: number, item: SlideTabItem) => void;
  className?: string;
}

const DEFAULT_ITEMS: SlideTabItem[] = [
  { label: "Home" },
  { label: "Pricing" },
  { label: "Features" },
  { label: "Docs" },
  { label: "Blog" },
];

export const SlideTabs = ({
  items = DEFAULT_ITEMS,
  activeIndex,
  onSelect,
  className = "",
}: SlideTabsProps) => {
  const [position, setPosition] = useState<CursorPosition>({
    left: 0,
    width: 0,
    opacity: 0,
  });
  const [internalSelected, setInternalSelected] = useState(0);
  const tabsRef = useRef<(HTMLLIElement | null)[]>([]);

  const selected =
    typeof activeIndex === "number" ? activeIndex : internalSelected;

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      if (selected < 0 || selected >= items.length) {
        setPosition((prev) => ({ ...prev, opacity: 0 }));
        return;
      }

      const selectedTab = tabsRef.current[selected];
      if (selectedTab) {
        const { width } = selectedTab.getBoundingClientRect();
        setPosition({
          left: selectedTab.offsetLeft,
          width,
          opacity: 1,
        });
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [selected, items.length]);

  const resetToSelected = () => {
    if (selected < 0 || selected >= items.length) {
      setPosition((prev) => ({ ...prev, opacity: 0 }));
      return;
    }

    const selectedTab = tabsRef.current[selected];
    if (selectedTab) {
      const { width } = selectedTab.getBoundingClientRect();
      setPosition({
        left: selectedTab.offsetLeft,
        width,
        opacity: 1,
      });
    }
  };

  return (
    <ul
      onMouseLeave={resetToSelected}
      className={`isolate relative mx-auto flex w-fit items-center rounded-full border border-[#17191B] bg-white p-1 ${className}`}
    >
      {items.map((item, i) => {
        const isActive = i === selected;
        return (
          <Tab
            key={item.href ?? item.label}
            ref={(el) => {
              tabsRef.current[i] = el;
            }}
            href={item.href}
            isActive={isActive}
            setPosition={setPosition}
            onClick={() => {
              if (typeof activeIndex !== "number") {
                setInternalSelected(i);
              }
              onSelect?.(i, item);
            }}
          >
            {item.label}
          </Tab>
        );
      })}

      <Cursor position={position} />
    </ul>
  );
};

interface TabProps {
  children: React.ReactNode;
  href?: string;
  isActive?: boolean;
  setPosition: React.Dispatch<React.SetStateAction<CursorPosition>>;
  onClick?: () => void;
}

const Tab = React.forwardRef<HTMLLIElement, TabProps>(
  ({ children, href, isActive, setPosition, onClick }, ref) => {
    const localRef = useRef<HTMLLIElement | null>(null);

    const setRefs = (node: HTMLLIElement | null) => {
      localRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    };

    const handleMouseEnter = () => {
      const el = localRef.current;
      if (!el) return;
      const { width } = el.getBoundingClientRect();
      setPosition({
        left: el.offsetLeft,
        width,
        opacity: 1,
      });
    };

    const itemClasses =
      "flex h-8 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium text-white";

    return (
      <li
        ref={setRefs}
        onMouseEnter={handleMouseEnter}
        className="relative z-10 list-none mix-blend-difference"
      >
        {href ? (
          <Link
            href={href}
            onClick={onClick}
            aria-current={isActive ? "page" : undefined}
            className={itemClasses}
          >
            {children}
          </Link>
        ) : (
          <button type="button" onClick={onClick} className={itemClasses}>
            {children}
          </button>
        )}
      </li>
    );
  }
);

Tab.displayName = "SlideTabsTab";

const Cursor = ({ position }: { position: CursorPosition }) => {
  return (
    <motion.li
      aria-hidden="true"
      initial={false}
      animate={{
        left: position.left,
        width: position.width,
        opacity: position.opacity,
      }}
      transition={{
        type: "spring",
        stiffness: 420,
        damping: 32,
      }}
      className="pointer-events-none absolute top-1 z-0 h-8 list-none rounded-full bg-[#17191B]"
    />
  );
};
