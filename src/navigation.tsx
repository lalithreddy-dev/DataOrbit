import { useEffect, useRef, useState } from "react";
import {
  Menu,
  X,
  House,
  CirclePlay,
  Trash2,
  Layers,
  Route,
  ShieldCheck,
  CircleHelp,
  type LucideIcon,
} from "lucide-react";
import { Brand } from "./common";
import "./navigation.css";
type Link = readonly [string, string, LucideIcon];
const site: Link[] = [
  ["home", "Home", House],
  ["Features", "Features", Layers],
  ["How-it-works", "How it works", Route],
  ["Privacy", "Privacy", ShieldCheck],
  ["FAQ", "FAQ", CircleHelp],
];
export function Navigation({
  pages,
  page,
  token,
  demo,
  remove,
}: {
  pages: readonly Link[];
  page: string;
  token: string;
  demo: (destination: string) => void;
  remove: () => void;
}) {
  const [open, set] = useState(false);
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) set(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        set(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  useEffect(() => set(false), [page]);
  const data = ["upload", "products", "studio"];
  const needsFile = (k: string) =>
    !token &&
    !["upload", "products"].includes(k) &&
    pages.some(([key]) => key === k);
  function link([key, title, Icon]: Link) {
    return (
      <a
        key={key}
        href={"#" + key}
        aria-current={key === page ? "page" : undefined}
        onClick={(e) => {
          set(false);
          if (needsFile(key)) {
            e.preventDefault();
            demo(key);
          }
        }}
      >
        <Icon />
        {title}
      </a>
    );
  }
  return (
    <div
      className="brand-menu"
      ref={root}
      onClick={(e) => {
        if ((e.target as Element).closest(".brand")) set(false);
      }}
    >
      <button
        className="nav-trigger"
        ref={trigger}
        type="button"
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        aria-controls="all-pages"
        onClick={() => set(!open)}
      >
        {open ? <X /> : <Menu />}
        <span>Menu</span>
      </button>
      <button className={"menu-backdrop " + (open ? "visible" : "")} tabIndex={-1} aria-hidden="true" onClick={() => set(false)} />
        <div
          className={"all-pages " + (open ? "visible" : "")}
          id="all-pages"
          role="navigation"
          aria-label="All pages"
          aria-hidden={!open}
          inert={!open}
        >
          <div className="menu-heading"><span>Navigate DataOrbit</span><button aria-label="Close menu" onClick={() => { set(false); trigger.current?.focus() }}><X /></button></div>
          <div className="menu-col">
            <small>Data</small>
            {data.map((k) => link(pages.find(([key]) => key === k)!))}
            <small>DataOrbit</small>
            {site.map(link)}
          </div>
          <div className="menu-col">
            <small>Analytics</small>
            {pages.filter(([k]) => !data.includes(k)).map(link)}
          </div>
          <div className="menu-footer">
            <span>
              {token === "demo"
                ? "Synthetic demo"
                : token
                  ? "Using your active dataset"
                  : "Analytics and cleaning open with sample data."}
            </span>
            {token ? (
              <button
                onClick={() => {
                  set(false);
                  remove();
                }}
              >
                <Trash2 />
                {token === "demo" ? "Exit demo" : "Delete dataset"}
              </button>
            ) : (
              <button
                onClick={() => {
                  set(false);
                  demo("overview");
                }}
              >
                <CirclePlay />
                Explore demo
              </button>
            )}
          </div>
        </div>
      <Brand />
    </div>
  );
}
