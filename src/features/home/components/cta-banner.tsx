"use client";

import { useState, useRef, useEffect, useSyncExternalStore } from "react";
import {
  Plus,
  UserPlus,
  Users,
  ChevronRight,
  ArrowRight,
  MessageSquare,
  MessageCircle,
  ArrowUpRight,
  Share2,
  Check,
} from "lucide-react";
import { EVENTS, GOOGLE_FORM_FEEDBACK_URL } from "@/lib/constants";
import { useLanguage } from "@/context/language-context";
import { DEFAULT_SHARE_URL, getWhatsAppShareUrl, shareWorkerHub } from "@/lib/share";
import { PwaInstallPrompt } from "@/components/shared/pwa-install-prompt";
import { AreaRequestForm } from "@/components/shared/area-request-form";

const subscribeNoop = () => () => {};

/**
 * Mobile Dual CTA Banner
 */
export function MobileCtaBanner() {
  const { t, language } = useLanguage();
  const [copied, setCopied] = useState(false);
  const shareUrl = useSyncExternalStore(
    subscribeNoop,
    () => window.location?.origin || DEFAULT_SHARE_URL,
    () => DEFAULT_SHARE_URL
  );
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const openModal = () =>
    window.dispatchEvent(new CustomEvent(EVENTS.OPEN_ADD_WORKER_MODAL));

  const handleGeneralShare = async () => {
    const outcome = await shareWorkerHub(language, shareUrl);
    if (outcome === "copied") {
      setCopied(true);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 2000);
    }
  };

  const whatsAppShareUrl = getWhatsAppShareUrl(language, shareUrl);

  return (
    <div className="mt-4">
      <div className="bg-primary/90 backdrop-blur-xl rounded-2xl p-6 shadow-xl relative overflow-hidden border border-white/10">
        <div className="absolute -top-8 -right-8 w-28 h-28 rounded-full bg-white/[0.07]" />
        <div className="absolute -bottom-5 -left-5 w-20 h-20 rounded-full bg-white/[0.04]" />
        <div className="absolute top-1/2 right-8 w-12 h-12 rounded-full bg-white/[0.06]" />

        <div className="relative z-10">
          <h3 className="text-[15px] font-extrabold text-white leading-tight">
            {t("cta.title")}
          </h3>
          <p className="text-[12px] text-white/70 mt-1.5 leading-relaxed">
            {t("cta.subtitleMobile")}
          </p>

          <div className="mt-4 flex gap-2.5">
            <button
              className="flex-1 bg-white text-primary font-bold text-[13px] px-3 py-3 rounded-xl shadow-sm hover:shadow-md active:scale-[0.97] transition-all cursor-pointer flex items-center justify-center gap-1.5"
              onClick={openModal}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("cta.listCardTitle")}
            </button>
            <button
              className="flex-1 bg-white/15 border border-white/20 text-white font-bold text-[13px] px-3 py-3 rounded-xl hover:bg-white/25 active:scale-[0.97] transition-all cursor-pointer flex items-center justify-center gap-1.5"
              onClick={openModal}
            >
              <UserPlus className="h-3.5 w-3.5" />
              {t("cta.addCardTitle")}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Area Expansion Request (Above Feedback Strip) */}
      <AreaRequestForm variant="card" />

      {/* Mobile Feedback Strip (Platform Suggestions) */}
      <a
        href={GOOGLE_FORM_FEEDBACK_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2.5 flex items-center justify-between bg-white border border-slate-200/80 rounded-xl px-3.5 py-2.5 shadow-2xs hover:border-primary/40 hover:shadow-xs active:scale-[0.99] transition-all duration-200 cursor-pointer group"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative w-6 h-6 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <span className="absolute -inset-0.5 rounded-lg bg-primary/15 animate-pulse motion-reduce:animate-none pointer-events-none" />
            <MessageSquare className="h-3.5 w-3.5 relative z-10 transition-transform duration-300 group-hover:scale-105" />
          </div>
          <span className="text-xs font-medium text-slate-600 truncate">
            {t("feedback.generalPrompt")}
          </span>
        </div>
        <span className="text-xs font-bold text-primary flex items-center gap-0.5 shrink-0 ml-2 group-hover:translate-x-0.5 transition-transform duration-200">
          {t("feedback.generalAction")}
          <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </a>

      {/* Mobile WhatsApp Save/Share + General Share Row */}
      <div className="mt-2.5 flex items-center bg-white border border-slate-200/80 rounded-xl shadow-2xs overflow-hidden">
        <a
          href={whatsAppShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 min-w-0 flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-emerald-50/40 active:bg-emerald-50/70 transition-colors cursor-pointer group"
        >
          <div className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200/70 flex items-center justify-center shrink-0">
            <MessageCircle className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-105" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-800 truncate leading-relaxed">
              {t("share.whatsappAction")}
            </p>
            <p className="text-[11px] text-slate-500 truncate leading-relaxed">
              {t("share.whatsappHint")}
            </p>
          </div>
        </a>

        <div className="w-px self-stretch bg-slate-100" />

        <button
          type="button"
          onClick={handleGeneralShare}
          aria-label={t("share.shareAriaLabel")}
          className="px-3.5 py-3 flex items-center justify-center gap-1.5 text-slate-500 hover:text-primary hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shrink-0"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" />
              <span className="text-[11px] font-semibold text-emerald-600">
                {t("share.copied")}
              </span>
            </>
          ) : (
            <Share2 className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Deferred Lightweight Home Screen Shortcut Option (Mobile Only) */}
      <PwaInstallPrompt />
    </div>
  );
}

/**
 * Desktop Dual CTA Banner
 */
export function DesktopCtaBanner() {
  const { t, language } = useLanguage();
  const openModal = () =>
    window.dispatchEvent(new CustomEvent(EVENTS.OPEN_ADD_WORKER_MODAL));

  return (
    <div className="w-full max-w-7xl mx-auto z-40 relative px-4 sm:px-6 lg:px-8 mt-2 sm:mt-8 mb-2">
      <div className="bg-white rounded-2xl lg:rounded-3xl p-6 lg:p-8 shadow-sm border border-slate-200/80 transition-all duration-300 flex flex-col lg:flex-row items-center justify-between gap-8 relative overflow-hidden">
        
        {/* Corner Glow Micro-Decorations */}
        <div className="absolute -top-20 -left-20 w-64 h-64 rounded-full bg-primary/[0.04] blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-slate-400/[0.04] blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 left-1/3 w-40 h-40 rounded-full bg-primary/[0.02] blur-2xl pointer-events-none" />

        {/* LEFT SIDE: Icon + Text */}
        <div className="flex items-center gap-5 lg:gap-6 flex-1 w-full relative z-10">
          {/* Big Icon */}
          <div className="w-16 h-16 lg:w-20 lg:h-20 rounded-full bg-white border border-slate-200/90 shadow-sm flex items-center justify-center flex-shrink-0 relative">
            <Users className="w-8 h-8 lg:w-9 lg:h-9 text-primary/80" />
            <div className="absolute bottom-0 right-0 bg-primary text-white rounded-full p-1 border-2 border-white shadow-sm">
              <Plus className="w-3 h-3 lg:w-3.5 lg:h-3.5" strokeWidth={3} />
            </div>
          </div>
          
          {/* Text */}
          <div className="flex-1 lg:pr-8 relative z-10">
            <h3 className="text-xl lg:text-2xl font-extrabold text-slate-900 tracking-tight">
              {t("cta.title")}
            </h3>
            {language === "en" ? (
              <p className="text-[13px] lg:text-[14px] text-slate-500 mt-1 lg:mt-1.5 font-medium leading-relaxed">
                Add workers or list your own services.<br className="hidden lg:block" />
                Together, we build a stronger community.
              </p>
            ) : (
              <p className="text-[13px] lg:text-[14px] text-slate-500 mt-1 lg:mt-1.5 font-medium leading-relaxed">
                തൊഴിലാളികളെ ചേർക്കുക അല്ലെങ്കിൽ നിങ്ങളുടെ സ്വന്തം സേവനങ്ങൾ ചേർക്കുക.<br className="hidden lg:block" />
                നമുക്കൊരുമിച്ച് വളരാം.
              </p>
            )}
          </div>
        </div>

        {/* Gradient Divider (Stripe/Vercel style) */}
        <div className="hidden lg:block self-stretch w-px relative flex-shrink-0">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-300 to-transparent" />
        </div>

        {/* RIGHT SIDE: 2 Sub-Card Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 flex-shrink-0 w-full lg:w-[540px] relative z-10">
          
          {/* Button 1: Add a Worker */}
          <button 
            onClick={openModal}
            className="group/add relative flex-1 bg-white border border-slate-200 hover:border-primary/30 hover:bg-primary/[0.02] rounded-2xl p-5 text-left transition-all duration-150 ease-out active:scale-[0.98] overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md cursor-pointer"
          >
            {/* Mount Shimmer */}
            <div className="absolute inset-0 -translate-x-[200%] animate-[shimmer_2s_ease-in-out_0.8s_1_forwards] bg-gradient-to-r from-transparent via-slate-100/60 to-transparent pointer-events-none skew-x-12" />
            {/* Soft Glow on hover */}
            <div className="absolute inset-0 opacity-0 group-hover/add:opacity-100 transition-opacity duration-500 bg-gradient-to-br from-primary/[0.03] to-transparent pointer-events-none" />

            <div className="flex items-start justify-between relative z-10 w-full">
              <div className="flex flex-col items-start gap-1">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-primary" />
                  <span className="font-bold text-[14px] lg:text-[15px] text-primary">{t("cta.addCardTitle")}</span>
                </div>
              </div>
              {/* Arrow with momentum slide */}
              <div className="w-7 h-7 lg:w-8 lg:h-8 rounded-full bg-primary flex items-center justify-center text-white transition-transform duration-300 group-hover/add:translate-x-1 relative flex-shrink-0">
                <ChevronRight className="w-4 h-4 transition-all duration-300 group-hover/add:opacity-0 group-hover/add:scale-75 absolute" />
                <ArrowRight className="w-4 h-4 transition-all duration-300 opacity-0 scale-75 group-hover/add:opacity-100 group-hover/add:scale-100 absolute" />
              </div>
            </div>
            {language === "en" ? (
              <p className="text-[12px] lg:text-[13px] text-slate-500 mt-3 font-medium leading-snug relative z-10">
                Know a skilled worker?<br className="hidden lg:block"/>Add them to the community.
              </p>
            ) : (
              <p className="text-[12px] lg:text-[13px] text-slate-500 mt-3 font-medium leading-snug relative z-10">
                നിങ്ങൾക്ക് പരിചയമുള്ള വിദഗ്ദ്ധ തൊഴിലാളികളുണ്ടോ?<br className="hidden lg:block"/>അവരെ ഇതിലേക്ക് ചേർക്കൂ.
              </p>
            )}
            {/* Friction label below subtext */}
            <div className="text-[11px] font-bold text-primary mt-2 relative z-10">
              {t("common.oneMin")}
            </div>
          </button>

          {/* Button 2: List Yourself */}
          <button 
            onClick={openModal}
            className="group/list relative flex-1 bg-[#f5f8fc] border border-transparent rounded-2xl p-5 text-left transition-all duration-150 ease-out active:scale-[0.98] overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md cursor-pointer"
          >
            {/* Mount Shimmer */}
            <div className="absolute inset-0 -translate-x-[200%] animate-[shimmer_2s_ease-in-out_0.5s_1_forwards] bg-gradient-to-r from-transparent via-white/60 to-transparent pointer-events-none skew-x-12" />
            {/* Soft Glow on hover */}
            <div className="absolute inset-0 opacity-0 group-hover/list:opacity-100 transition-opacity duration-500 bg-gradient-to-br from-primary/[0.04] to-transparent pointer-events-none" />

            <div className="flex items-start justify-between relative z-10 w-full">
              <div className="flex flex-col items-start gap-1">
                <div className="flex items-center gap-2">
                  <Plus className="w-5 h-5 text-primary" />
                  <span className="font-bold text-[14px] lg:text-[15px] text-primary">{t("cta.listCardTitle")}</span>
                </div>
              </div>
              {/* Arrow with momentum slide */}
              <div className="w-7 h-7 lg:w-8 lg:h-8 rounded-full bg-primary flex items-center justify-center text-white transition-transform duration-300 group-hover/list:translate-x-1 relative flex-shrink-0">
                <ChevronRight className="w-4 h-4 transition-all duration-300 group-hover/list:opacity-0 group-hover/list:scale-75 absolute" />
                <ArrowRight className="w-4 h-4 transition-all duration-300 opacity-0 scale-75 group-hover/list:opacity-100 group-hover/list:scale-100 absolute" />
              </div>
            </div>
            {language === "en" ? (
              <p className="text-[12px] lg:text-[13px] text-slate-500 mt-3 font-medium leading-snug relative z-10">
                Offer your services and get<br className="hidden lg:block"/>discovered by locals.
              </p>
            ) : (
              <p className="text-[12px] lg:text-[13px] text-slate-500 mt-3 font-medium leading-snug relative z-10">
                നിങ്ങളുടെ സേവനങ്ങൾ ഇവിടെ ചേർത്ത്<br className="hidden lg:block"/>കൂടുതൽ ആളുകളിലേക്ക് എത്തൂ.
              </p>
            )}
            {/* Friction label below subtext */}
            <div className="text-[11px] font-bold text-emerald-600 mt-2 relative z-10">
              {t("common.alwaysFree")}
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
