"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button, Icon, type IconName } from "./workspace-ui";

const navigation = [
  { title: "내 계획", description: "학기 일정과 이수 요건 요약", href: "/", icon: "overview" },
  { title: "이수 진단", description: "수강 기록과 충족 요건 확인", href: "/progress", icon: "progress" },
  { title: "학기별 로드맵", description: "학기별 추천 계획 생성과 대안 비교", href: "/roadmap", icon: "calendar" },
  { title: "프로그램 탐색", description: "트랙별 검증 범위와 지난 모집 기록 비교", href: "/programs", icon: "file" },
] as const satisfies readonly { title: string; description: string; href: string; icon: IconName }[];

const destinations = [
  ...navigation,
  { title: "예시 이수 진단", description: "예시 수강 기록으로 체험", href: "/progress?mode=demo", icon: "progress" },
  { title: "예시 로드맵", description: "학기별 예시 계획 열기", href: "/roadmap?mode=demo", icon: "calendar" },
] as const;

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches = destinations.filter(({ title, description }) =>
    words.every((word) => `${title} ${description}`.toLocaleLowerCase().includes(word)),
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
    <div className="app-shell" data-collapsed={collapsed}>
      <a className="skip-link" href="#main">본문으로</a>
      <aside className="workspace-sidebar">
        <div className="sidebar-heading">
          <Link href="/" className="wordmark" aria-label="PNU BootPath 홈">
            <BrandMark /><span>BootPath<small>PNU AI 부트캠프</small></span>
          </Link>
          <Button
            variant="icon"
            className="rail-toggle"
            onClick={() => setCollapsed((previous) => !previous)}
            aria-label={collapsed ? "탐색 펼치기" : "탐색 접기"}
            title={collapsed ? "탐색 펼치기" : "탐색 접기"}
            aria-expanded={!collapsed}
            aria-controls="workspace-navigation"
          ><Icon name="rail" /></Button>
        </div>
        <nav id="workspace-navigation" className="workspace-navigation" aria-label="주 메뉴">
          <span className="nav-caption">작업 공간</span>
          {navigation.map(({ title, href, icon }) => (
            <Link key={href} href={href} className="rail-link" title={title} aria-label={title} aria-current={current?.href === href ? "page" : undefined}>
              <Icon name={icon} /><span>{title}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <a href="https://swedu.pusan.ac.kr/swedu/16181/subview.do" className="rail-link" target="_blank" rel="noreferrer" aria-label="부트캠프 안내, 새 탭" title="부트캠프 안내">
            <Icon name="file" /><span>부트캠프 안내</span><Icon name="external" className="outbound-icon" />
          </a>
        </div>
      </aside>
      <div className="workspace-content">
        <header className="workspace-bar">
          <div className="breadcrumb"><span>작업 공간</span><Icon name="chevron" /><strong>{current?.title ?? "BootPath"}</strong></div>
          <Link className="wordmark mobile-wordmark" href="/" aria-label="PNU BootPath 홈"><BrandMark /><span>BootPath</span></Link>
          <Button variant="ghost" className="command-trigger" aria-label="빠른 이동" aria-keyshortcuts="Control+K Meta+K" onClick={openCommands}>
            <Icon name="search" /><span>빠른 이동</span><kbd>Ctrl K</kbd>
          </Button>
        </header>
        <nav className="mobile-navigation" aria-label="주 메뉴">
          {navigation.map(({ title, href, icon }) => (
            <Link href={href} key={href} aria-label={title} aria-current={current?.href === href ? "page" : undefined}>
              <Icon name={icon} /><span>{href === "/roadmap" ? "로드맵" : href === "/programs" ? "프로그램" : title}</span>
            </Link>
          ))}
        </nav>
        {children}
      </div>
      <dialog
        ref={dialog}
        className="command-dialog"
        aria-label="빠른 이동"
        onClose={() => returnFocus.current?.focus()}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      >
        <div className="command-content">
          <div className="command-input">
            <Icon name="search" />
            <input
              ref={searchField}
              value={query}
              onChange={(event) => { setQuery(event.currentTarget.value); setActiveIndex(0); }}
              onKeyDown={navigateMatches}
              placeholder="이동할 화면 검색"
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
            {matches.map(({ title, description, href, icon }, index) => (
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
                <Icon name={icon} /><span><strong>{title}</strong><small>{description}</small></span><Icon name="arrow" />
              </button>
            ))}
          </div>
          {!matches.length && <p className="command-empty" role="status">일치하는 화면이 없습니다.</p>}
          <div className="command-footer"><span><kbd>↑</kbd> <kbd>↓</kbd> 선택</span><span><kbd>↵</kbd> 이동</span><span><kbd>Esc</kbd> 닫기</span></div>
        </div>
      </dialog>
    </div>
  );
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4.5 17h4.4l4.1-9.4h6.4" /><circle cx="6" cy="17" r="2" fill="var(--primary)" /><circle cx="18" cy="7.6" r="2" fill="var(--primary)" />
      </svg>
    </span>
  );
}
