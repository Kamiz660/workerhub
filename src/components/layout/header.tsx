"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HardHat,
  User,
  LogOut,
  Share2,
  Check,
  Briefcase,
  MessageSquare,
  Users,
  UserCircle2,
} from "lucide-react";
import { useLanguage } from "@/context/language-context";
import { useAuth } from "@/context/auth-context";
import { AuthDialog } from "@/components/shared/auth-dialog";
import { shareWorkerHub } from "@/lib/share";
import { EVENTS } from "@/lib/constants";

export function Header() {
  const { language, setLanguage, t } = useLanguage();
  const { user, loading, logout } = useAuth();
  const pathname = usePathname() || "/";
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const handleHeaderShare = async () => {
    const outcome = await shareWorkerHub(language);
    if (outcome === "copied") {
      setCopied(true);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 2000);
    }
  };

  const initials = user?.name ? user.name.charAt(0).toUpperCase() : "U";

  const isWorkersActive = pathname === "/" || pathname.startsWith("/workers");
  const isJobsActive = pathname.startsWith("/jobs");
  const isMessagesActive = pathname.startsWith("/messages");
  const isAccountActive = pathname.startsWith("/account");

  return (
    <>
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-6">
              <Link
                href="/"
                onClick={() => {
                  if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent(EVENTS.RESET_HOME));
                    if (window.location.pathname === "/") {
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                  }
                }}
                className="flex items-center gap-3.5 cursor-pointer"
                id="header-logo"
              >
                <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-xs">
                  <HardHat className="h-4 w-4 text-white" strokeWidth={2} />
                </div>
                <span className="text-xl font-bold text-gray-900">
                  Worker<span className="text-primary">Hub</span>
                </span>
              </Link>

              {/* Desktop-only Navigation */}
              <nav
                aria-label="Primary"
                className="hidden sm:flex items-center gap-1"
              >
                <Link
                  href="/"
                  className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                    isWorkersActive
                      ? "bg-primary/10 text-primary"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  {t("nav.workers")}
                </Link>
                <Link
                  href="/jobs"
                  className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                    isJobsActive
                      ? "bg-primary/10 text-primary"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  {t("nav.jobs")}
                </Link>
                <Link
                  href="/messages"
                  className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                    isMessagesActive
                      ? "bg-primary/10 text-primary"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  {t("nav.messages")}
                </Link>
                {user && (
                  <Link
                    href="/account"
                    className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                      isAccountActive
                        ? "bg-primary/10 text-primary"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                    }`}
                  >
                    {t("nav.account")}
                  </Link>
                )}
              </nav>
            </div>

            <div className="flex items-center gap-3">
              {/* Sliding Language Segment Toggle */}
              <div className="relative flex items-center bg-slate-100 p-0.5 rounded-full border border-slate-200/50 w-20 h-[34px] select-none">
                <div
                  className="absolute top-0.5 bottom-0.5 w-[36px] bg-white rounded-full shadow-sm border border-slate-200/30 transition-all duration-200 ease-out"
                  style={{ left: language === "en" ? "2px" : "40px" }}
                />
                <button
                  onClick={() => setLanguage("en")}
                  className={`flex-1 text-center text-xs font-normal z-10 transition-colors cursor-pointer select-none leading-none h-full ${language === "en" ? "text-primary" : "text-slate-500 hover:text-slate-700"}`}
                >
                  EN
                </button>
                <button
                  onClick={() => setLanguage("ml")}
                  className={`flex-1 text-center text-xs font-normal z-10 transition-colors cursor-pointer select-none leading-none h-full ${language === "ml" ? "text-primary" : "text-slate-500 hover:text-slate-700"}`}
                >
                  അ
                </button>
              </div>

              {/* Mobile-only non-intrusive Share button */}
              <button
                type="button"
                onClick={handleHeaderShare}
                aria-label={t("share.shareAriaLabel")}
                title={copied ? t("share.copied") : t("share.shareAriaLabel")}
                className="sm:hidden flex items-center justify-center text-gray-500 hover:text-primary active:scale-95 transition-all p-1.5 rounded-lg cursor-pointer"
              >
                {copied ? (
                  <Check className="h-4.5 w-4.5 text-emerald-600" strokeWidth={2} />
                ) : (
                  <Share2 className="h-4.5 w-4.5" strokeWidth={1.75} />
                )}
              </button>

              {/* Auth state button / user badge */}
              {loading ? (
                <div
                  data-testid="header-auth-loading"
                  className="w-20 h-9 bg-slate-100 animate-pulse rounded-xl"
                />
              ) : user ? (
                <div className="flex items-center gap-2">
                  <Link
                    href="/account"
                    className="flex items-center gap-2 bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 transition-colors"
                  >
                    <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">
                      {initials}
                    </div>
                    <span className="text-xs font-semibold text-gray-800 max-w-[100px] truncate hidden sm:inline">
                      {user.name}
                    </span>
                  </Link>
                  <button
                    onClick={() => logout()}
                    id="header-logout-btn"
                    title={t("common.logout")}
                    className="flex items-center justify-center text-gray-500 hover:text-red-600 active:scale-95 transition-all p-2 rounded-xl border border-slate-200/80 hover:bg-red-50 hover:border-red-200 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.75} />
                    <span className="sr-only sm:not-sr-only sm:text-xs sm:font-semibold sm:ml-1.5">
                      {t("common.logout")}
                    </span>
                  </button>
                </div>
              ) : (
                <button
                  id="header-login-btn"
                  onClick={() => setAuthDialogOpen(true)}
                  className="flex items-center justify-center text-gray-500 hover:text-primary/80 active:scale-95 transition-all p-1 cursor-pointer
                    sm:bg-primary/5 sm:border sm:border-primary/15 sm:text-primary sm:hover:bg-primary/10 sm:px-3.5 sm:py-2 sm:rounded-xl sm:font-semibold sm:text-sm sm:gap-1.5"
                >
                  <User className="h-6 w-6 sm:h-4.5 sm:w-4.5" strokeWidth={1.5} />
                  <span className="hidden sm:inline">{t("common.login")}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile-only Bottom Tab Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 flex items-center justify-around shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        <Link
          href="/"
          className={`flex flex-col items-center justify-center min-w-[64px] py-1 rounded-xl text-[11px] font-semibold transition-colors ${
            isWorkersActive ? "text-primary" : "text-slate-500"
          }`}
        >
          <Users className="h-5 w-5 mb-0.5" strokeWidth={isWorkersActive ? 2.2 : 1.75} />
          <span>{t("nav.workers")}</span>
        </Link>
        <Link
          href="/jobs"
          className={`flex flex-col items-center justify-center min-w-[64px] py-1 rounded-xl text-[11px] font-semibold transition-colors ${
            isJobsActive ? "text-primary" : "text-slate-500"
          }`}
        >
          <Briefcase className="h-5 w-5 mb-0.5" strokeWidth={isJobsActive ? 2.2 : 1.75} />
          <span>{t("nav.jobs")}</span>
        </Link>
        <Link
          href="/messages"
          className={`flex flex-col items-center justify-center min-w-[64px] py-1 rounded-xl text-[11px] font-semibold transition-colors ${
            isMessagesActive ? "text-primary" : "text-slate-500"
          }`}
        >
          <MessageSquare className="h-5 w-5 mb-0.5" strokeWidth={isMessagesActive ? 2.2 : 1.75} />
          <span>{t("nav.messages")}</span>
        </Link>
        <Link
          href="/account"
          className={`flex flex-col items-center justify-center min-w-[64px] py-1 rounded-xl text-[11px] font-semibold transition-colors ${
            isAccountActive ? "text-primary" : "text-slate-500"
          }`}
        >
          <UserCircle2 className="h-5 w-5 mb-0.5" strokeWidth={isAccountActive ? 2.2 : 1.75} />
          <span>{t("nav.account")}</span>
        </Link>
      </nav>

      <AuthDialog
        open={authDialogOpen}
        onOpenChange={setAuthDialogOpen}
        initialMode="login"
      />
    </>
  );
}
