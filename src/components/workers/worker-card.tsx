"use client";

import Link from "next/link";
import { MapPin, BadgeCheck, Phone, MessageCircle, ChevronRight, Languages, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { getTelLink, getWhatsAppLink } from "@/lib/contact";
import { trackMetaConversion } from "@/lib/meta-tracker";
import { trackClarityEvent } from "@/lib/clarity";
import type { Worker } from "@/lib/types";
import { useLanguage } from "@/context/language-context";

const LANGUAGE_ML_MAP: Record<string, string> = {
  Malayalam: "മലയാളം",
  Hindi: "ഹിന്ദി",
  English: "ഇംഗ്ലീഷ്",
  Tamil: "തമിഴ്",
};

interface WorkerCardProps {
  worker: Worker;
}

export function WorkerCard({ worker }: WorkerCardProps) {
  const { t, language } = useLanguage();
  const displayName = worker.name?.trim() || "Worker";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase() || "W";

  // Location display with "· Nearby areas"
  const rawLocation = worker.location?.trim() || "Koothattukulam";
  const locationDisplay = language === "ml"
    ? `${rawLocation === "Koothattukulam" ? "കൂത്താട്ടുകുളം" : rawLocation} · സമീപ പ്രദേശങ്ങൾ`
    : `${rawLocation} · Nearby areas`;

  // Profession display
  const professionDisplay = worker.profession || "Electrician & Plumber";

  // Top services + Others
  const topServices = (worker.services || []).slice(0, 3);

  // Languages spoken
  const languagesDisplay = (worker.languages ?? [])
    .map((lang) => (language === "ml" ? LANGUAGE_ML_MAP[lang] ?? lang : lang))
    .join(", ");

  const telLink = getTelLink(worker.phone);
  const whatsAppLink = getWhatsAppLink(worker.phone);
  const isPending = worker.status === "pending";

  const trackCardEvent = (
    eventName: "worker_clicked" | "contact_phone" | "contact_whatsapp"
  ) => {
    trackClarityEvent(eventName, {
      workerId: worker.id,
      workerName: displayName,
      surface: "worker_card",
    });
  };

  const avatarBox = (
    <div className="relative flex-shrink-0 group/avatar">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100/70 border-2 border-primary/20 text-primary font-extrabold text-xl flex items-center justify-center shadow-xs group-hover/avatar:border-primary transition-all">
        {initials}
      </div>
      {worker.verified && !isPending && (
        <div className="absolute -bottom-1.5 -right-1.5 bg-white rounded-full p-0.5 shadow-sm" title="Verified Worker">
          <BadgeCheck className="h-5 w-5 text-primary fill-blue-50" />
        </div>
      )}
    </div>
  );

  return (
    <Card
      className="group relative bg-white border border-slate-200/90 hover:border-primary/40 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between"
      id={`worker-card-${worker.id}`}
    >
      <div>
        {/* Top: Avatar + Name + Verified + Location */}
        <div className="flex items-start gap-4">
          {isPending ? (
            avatarBox
          ) : (
            <Link
              href={`/workers/${worker.id}`}
              onClick={() => trackCardEvent("worker_clicked")}
              className="flex-shrink-0"
            >
              {avatarBox}
            </Link>
          )}

          <div className="flex-1 min-w-0">
            <div>
              {isPending ? (
                <div className="flex items-center justify-between gap-1.5">
                  <h3 className="font-bold text-gray-900 text-lg leading-snug tracking-tight truncate">
                    {displayName}
                  </h3>
                </div>
              ) : (
                <Link
                  href={`/workers/${worker.id}`}
                  onClick={() => trackCardEvent("worker_clicked")}
                  className="flex items-center justify-between gap-1.5 group/name transition-colors"
                >
                  <h3 className="font-bold text-gray-900 text-lg leading-snug tracking-tight group-hover/name:text-primary transition-colors truncate">
                    {displayName}
                  </h3>
                  <ChevronRight className="h-5 w-5 text-slate-400 group-hover/name:text-primary group-hover/name:translate-x-0.5 transition-all flex-shrink-0" />
                </Link>
              )}
              <p className="text-sm font-semibold text-primary mt-0.5">
                {professionDisplay}
              </p>
            </div>

            {/* Location row with "· Nearby areas" */}
            <div className="flex items-center gap-1.5 mt-2 text-xs font-medium text-gray-800">
              <MapPin className="h-3.5 w-3.5 text-primary flex-shrink-0" />
              <span className="truncate">{locationDisplay}</span>
            </div>
          </div>
        </div>

        {/* Live Availability Strip */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
            <span className="font-semibold text-emerald-700">
              {language === "en" ? "Available for calls & visits" : "നേരിട്ടുള്ള സേവനങ്ങൾക്ക് ലഭ്യമാണ്"}
            </span>
          </div>
        </div>

        {/* Languages Spoken */}
        {languagesDisplay && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
            <Languages className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
            <span className="truncate">
              <span className="font-medium text-slate-500">
                {language === "en" ? "Speaks:" : "ഭാഷ:"}
              </span>{" "}
              <span className="font-semibold text-slate-700">{languagesDisplay}</span>
            </span>
          </div>
        )}

        {/* Services Chips with Others */}
        {topServices.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {topServices.map((service) => (
              <span
                key={service}
                className="text-[11px] font-medium bg-slate-50/90 border border-slate-200/60 text-slate-500 px-2.5 py-1 rounded-lg"
              >
                {service}
              </span>
            ))}
            <span className="text-[11px] font-medium bg-slate-50/90 border border-slate-200/60 text-slate-500 px-2.5 py-1 rounded-lg">
              {language === "en" ? "+ Others" : "+ മറ്റുള്ളവ"}
            </span>
          </div>
        )}
      </div>

      {/* Verification / Under Review Badge & Actions */}
      <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-col gap-2.5">
        {isPending ? (
          <>
            <div className="flex items-center justify-start gap-2 text-[13px] font-bold text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl py-1.5 px-3 select-none">
              <Clock className="h-4 w-4 text-amber-600 flex-shrink-0" />
              <span>
                {language === "en"
                  ? "Under Review · Visible only to you"
                  : "പരിശോധനയിലാണ് · നിങ്ങൾക്ക് മാത്രം കാണാം"}
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed px-0.5">
              {language === "en"
                ? "Your listing will appear publicly once confirmed."
                : "അംഗീകരിച്ചതിനുശേഷം നിങ്ങളുടെ പ്രൊഫൈൽ എല്ലാവർക്കും കാണാം."}
            </p>
          </>
        ) : (
          <>
            {worker.verified && (
              <div className="flex items-center justify-start gap-2 text-[13px] font-bold text-primary bg-blue-50/90 border border-primary/20 rounded-xl py-1.5 px-3 select-none">
                <BadgeCheck className="h-4.5 w-4.5 text-primary fill-blue-100 flex-shrink-0" />
                <span>{language === "en" ? "Phone & Identity Verified" : "ഫോൺ & തിരിച്ചറിയൽ രേഖകൾ പരിശോധിച്ചത്"}</span>
              </div>
            )}

            {/* Action Buttons: Direct Call & WhatsApp */}
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={telLink}
                onClick={() => {
                  trackMetaConversion("Contact", {
                    content_name: "phone_call",
                    content_category: worker.category,
                  });
                  trackCardEvent("contact_phone");
                }}
                className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-white font-bold text-sm py-2.5 px-3 rounded-xl shadow-xs hover:shadow-md transition-all active:scale-95 cursor-pointer"
                id={`call-btn-${worker.id}`}
              >
                <Phone className="h-4 w-4 flex-shrink-0" />
                <span>{t("card.callNow")}</span>
              </a>
              <a
                href={whatsAppLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackMetaConversion("Contact", {
                    content_name: "whatsapp",
                    content_category: worker.category,
                  });
                  trackCardEvent("contact_whatsapp");
                }}
                className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm py-2.5 px-3 rounded-xl shadow-xs hover:shadow-md transition-all active:scale-95 cursor-pointer"
                id={`whatsapp-btn-${worker.id}`}
              >
                <MessageCircle className="h-4 w-4 flex-shrink-0" />
                <span>WhatsApp</span>
              </a>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
