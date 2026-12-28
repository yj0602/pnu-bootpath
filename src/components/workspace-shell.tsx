"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button, Icon } from "./workspace-ui";

const navigation = [
  { title: "홈", href: "/" },
  { title: "이수 진단", href: "/progress" },
  { title: "로드맵", href: "/roadmap" },
  { title: "프로그램", href: "/programs" },
] as const;

const destinations = [
  ...navigation,
  { title: "예시 이수 진단", href: "/progress?mode=demo" },
  { title: "예시 로드맵", href: "/roadmap?mode=demo" },
] as const;

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches = destinations.filter(({ title }) =>
    words.every((word) => title.toLocaleLowerCase().includes(word)),
  );
  const selectedIndex = Math.min(activeIndex, Math.max(0, matches.length - 1));
  const current = navigation.find(({ href }) => href === path || (href !== "/" && path.startsWith(`${href}/`)));

  const openCommands = useCallback(() => {
    if (dialog.current?.open) return;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery("");
    setActiveIndex(0);
    dialog.current?.showModal();
    searchField.current?.focus();
  }, []);

  useEffect(() => {
    function onShortcut(event: globalThis.KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "k" || event.isComposing) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable=true]")) return;
      event.preventDefault();
      openCommands();
    }
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [openCommands]);

  function openDestination(href: string) {
    dialog.current?.close();
    router.push(href);
  }

  function navigateMatches(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !matches.length) return;
    if (event.key === "Enter") {
      event.preventDefault();
      openDestination(matches[selectedIndex].href);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const next = (selectedIndex + direction + matches.length) % matches.length;
      setActiveIndex(next);
      document.getElementById(`command-option-${next}`)?.scrollIntoView({ block: "nearest" });
    }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">본문으로</a>
      <header className="top-bar">
        <div className="top-bar-inner">
          <Link href="/" className="wordmark" aria-label="PNU BootPath 처음으로"><BrandMark />PNU BootPath</Link>
          <nav className="main-nav" aria-label="주 메뉴">
            {navigation.map(({ title, href }) => (
              <Link key={href} href={href} aria-current={current?.href === href ? "page" : undefined}>{title}</Link>
            ))}
          </nav>
          <Button variant="icon" className="command-trigger" aria-label="빠른 이동" title="빠른 이동 (Ctrl K)" aria-keyshortcuts="Control+K Meta+K" onClick={openCommands}>
            <Icon name="search" />
          </Button>
        </div>
      </header>
      {children}
      <footer className="site-footer">
        <span>PNU BootPath · 공모전 프로토타입 · 이수 승인은 학교에서 확인하세요</span>
        <a href="https://swedu.pusan.ac.kr/swedu/16181/subview.do" target="_blank" rel="noreferrer">부트캠프 공식 안내 ↗</a>
      </footer>
      <dialog
        ref={dialog}
        className="sheet command-dialog"
        aria-label="빠른 이동"
        onClose={() => returnFocus.current?.focus()}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      >
        <div>
          <div className="command-input">
            <Icon name="search" />
            <input
              ref={searchField}
              value={query}
              onChange={(event) => { setQuery(event.currentTarget.value); setActiveIndex(0); }}
              onKeyDown={navigateMatches}
              placeholder="어디로 갈까요?"
              aria-label="이동할 화면 검색"
              role="combobox"
              aria-expanded="true"
              aria-controls="command-results"
              aria-activedescendant={matches.length ? `command-option-${selectedIndex}` : undefined}
              autoComplete="off"
            />
            <Button variant="icon" aria-label="빠른 이동 닫기" onClick={() => dialog.current?.close()}><Icon name="close" /></Button>
          </div>
          <div id="command-results" className="command-results" role="listbox" aria-label="이동할 화면">
            {matches.map(({ title, href }, index) => (
              <button
                key={href}
                id={`command-option-${index}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={index === selectedIndex}
                onPointerMove={() => setActiveIndex(index)}
                onClick={() => openDestination(href)}
              >
                {title}<Icon name="arrow" />
              </button>
            ))}
          </div>
          {!matches.length && <p className="command-empty" role="status">일치하는 화면이 없어요.</p>}
        </div>
      </dialog>
    </div>
  );
}

function BrandMark() {
  return (
    <svg aria-hidden="true" width="30" height="30" viewBox="0 0 30 30" fill="none">
      <path d="M3 22h7l9-14h8" stroke="var(--line)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10" cy="22" r="4.5" fill="var(--paper)" stroke="var(--ink)" strokeWidth="3" />
      <circle cx="19" cy="8" r="4.5" fill="var(--paper)" stroke="var(--ink)" strokeWidth="3" />
    </svg>
  );
}
