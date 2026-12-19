"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  Clock,
  BadgeCheck,
  CheckCircle2,
  Star,
  Phone,
  MessageSquare,
  ShieldCheck,
  Loader2,
  Award,
  Sparkles,
  Shield,
  Zap,
  Flag,
  AlertCircle,
  Check,
  Compass,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Worker, Review, WorkerOwnerStatus } from "@/lib/types";
import { useLanguage } from "@/context/language-context";
import { useAuth } from "@/context/auth-context";
import { AuthDialog } from "@/components/shared/auth-dialog";
import { RequestRemovalDialog } from "@/components/shared/request-removal-dialog";
import { WorkerCredentialsPanel } from "@/features/workers/components/worker-credentials-panel";
import { ClaimWorkerDialog } from "@/features/workers/components/claim-worker-dialog";
import { getTelLink, getWhatsAppLink } from "@/lib/contact";
import { trackMetaConversion } from "@/lib/meta-tracker";
import { trackClarityEvent } from "@/lib/clarity";
import { getWorkerOwnerStatus } from "@/lib/workers-api";
import { startOrOpenConversation } from "@/lib/messages-api";
import {
  getReviewsByWorkerId,
  hasUserReviewedWorker,
  submitReview,
} from "@/services/workers";

interface WorkerProfileClientProps {
  initialWorker: Worker;
  initialReviews: Review[];
  initialReviewsError?: boolean;
}

export function WorkerProfileClient({
  initialWorker,
  initialReviews,
  initialReviewsError = false,
}: WorkerProfileClientProps) {
  const { t, language } = useLanguage();
  const { user, myWorker, refreshMyWorker } = useAuth();
  const router = useRouter();
  const [worker, setWorker] = useState<Worker>(initialWorker);
  const [ownerStatus, setOwnerStatus] = useState<WorkerOwnerStatus>({
    isClaimed: false,
    isOwner: false,
    ownerId: null,
  });
  const [claimDialogOpen, setClaimDialogOpen] = useState(false);
  const [startingDm, setStartingDm] = useState(false);
  const [dmError, setDmError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [reviewsError, setReviewsError] = useState<boolean>(initialReviewsError);
  const [retryingReviews, setRetryingReviews] = useState<boolean>(false);
  const [reviewedState, setReviewedState] = useState<{ key: string; value: boolean }>({
    key: "",
    value: false,
  });
  const currentReviewKey = user ? `${worker.id}:${user.id}` : null;
  const hasReviewed = Boolean(
    currentReviewKey &&
      reviewedState.key === currentReviewKey &&
      reviewedState.value
  );
  const [reviewRating, setReviewRating] = useState<number>(0);
  const [reviewComment, setReviewComment] = useState<string>("");
  const [reviewHp, setReviewHp] = useState<string>("");
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false);
  const [reviewSubmitError, setReviewSubmitError] = useState<string | null>(null);
  const [reviewSubmitSuccess, setReviewSubmitSuccess] = useState<boolean>(false);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);

  // Report Profile Modal state
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [removalDialogOpen, setRemovalDialogOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getWorkerOwnerStatus(worker.id)
      .then((status) => {
        if (active) setOwnerStatus(status);
      })
      .catch(() => {
        // Non-blocking for seed profiles or offline state
      });
    return () => {
      active = false;
    };
  }, [worker.id, user?.id]);

  const handleStartDirectMessage = async () => {
    setDmError(null);
    if (!user) {
      setAuthDialogOpen(true);
      return;
    }
    if (!ownerStatus.ownerId || ownerStatus.ownerId === user.id || startingDm) {
      return;
    }
    setStartingDm(true);
    try {
      const conv = await startOrOpenConversation({
        recipientUserId: ownerStatus.ownerId,
        workerId: worker.id,
      });
      router.push(`/messages/${conv.id}`);
    } catch (err) {
      setDmError(
        err instanceof Error ? err.message : "Unable to start direct message."
      );
    } finally {
      setStartingDm(false);
    }
  };

  useEffect(() => {
    trackMetaConversion("ViewContent", {
      content_name: worker.profession,
      content_category: worker.category,
    });
  }, [worker.profession, worker.category]);

  function handleContactClick(method: "phone" | "whatsapp") {
    trackMetaConversion("Contact", {
      content_name: method === "phone" ? "phone_call" : "whatsapp",
      content_category: worker.category,
    });
    trackClarityEvent(
      method === "phone" ? "contact_phone" : "contact_whatsapp",
      {
        workerId: worker.id,
        workerName: worker.name,
        surface: "worker_profile",
      }
    );
  }

  useEffect(() => {
    let active = true;

    async function refreshReviews() {
      try {
        const freshReviews = await getReviewsByWorkerId(worker.id);
        if (active) {
          setReviews((prev) =>
            prev.length === 0 && freshReviews.length === 0 ? prev : freshReviews
          );
          setReviewsError(false);
        }
      } catch {
        if (active) {
          setReviewsError(true);
        }
      }
    }

    refreshReviews();

    return () => {
      active = false;
    };
  }, [worker.id]);

  useEffect(() => {
    if (!currentReviewKey) {
      return;
    }

    let active = true;
    const reviewKey = currentReviewKey;

    async function checkReviewed() {
      try {
        const reviewed = await hasUserReviewedWorker(worker.id);
        if (active) {
          setReviewedState({ key: reviewKey, value: reviewed });
        }
      } catch {
        // Non-blocking: DB unique constraint still protects duplicate submits
      }
    }

    checkReviewed();

    return () => {
      active = false;
    };
  }, [worker.id, currentReviewKey]);

  const handleRetryLoadReviews = async () => {
    setRetryingReviews(true);
    try {
      const freshReviews = await getReviewsByWorkerId(worker.id);
      setReviews(freshReviews);
      setReviewsError(false);
    } catch {
      setReviewsError(true);
    } finally {
      setRetryingReviews(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingReview) return;

    setReviewSubmitError(null);
    setReviewSubmitSuccess(false);

    if (reviewRating < 1 || reviewRating > 5) {
      setReviewSubmitError(
        language === "en"
          ? "Please select a star rating."
          : "ദയവായി സ്റ്റാർ റേറ്റിംഗ് തിരഞ്ഞെടുക്കുക."
      );
      return;
    }

    const trimmedComment = reviewComment.trim();
    if (trimmedComment.length < 10) {
      setReviewSubmitError(
        language === "en"
          ? "Please write at least 10 characters."
          : "ദയവായി കുറഞ്ഞത് 10 അക്ഷരങ്ങളെങ്കിലും എഴുതുക."
      );
      return;
    }

    setIsSubmittingReview(true);
    try {
      const created = await submitReview({
        workerId: worker.id,
        rating: reviewRating,
        comment: trimmedComment,
        hp_website: reviewHp,
      });
      setReviews((prev) => [created, ...prev]);
      setReviewsError(false);
      if (currentReviewKey) {
        setReviewedState({ key: currentReviewKey, value: true });
      }
      setReviewSubmitSuccess(true);
      setReviewRating(0);
      setReviewComment("");
      setReviewHp("");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : language === "en"
          ? "Could not submit review. Please try again."
          : "റിവ്യൂ സമർപ്പിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.";
      if (msg.toLowerCase().includes("already reviewed") && currentReviewKey) {
        setReviewedState({ key: currentReviewKey, value: true });
      }
      setReviewSubmitError(msg);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const displayRating =
    reviews.length > 0
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : worker.rating;
  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    setIsSubmittingReport(true);
    setTimeout(() => {
      setIsSubmittingReport(false);
      setReportSubmitted(true);
      setTimeout(() => {
        setReportDialogOpen(false);
        setReportSubmitted(false);
        setReportReason("");
      }, 1800);
    }, 500);
  };

  const displayName = worker.name?.trim() || "Worker";
  const firstName = displayName.split(" ")[0];

  const initials =
    displayName
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .toUpperCase() || "W";

  const rawLocation = worker.location?.trim() || "Local Area";
  const locationDisplay =
    language === "ml" && rawLocation === "Koothattukulam"
      ? "കൂത്താട്ടുകുളം"
      : rawLocation;

  const rawProfession = worker.profession?.trim() || worker.category || "Professional";
  const professionDisplay =
    language === "ml"
      ? t(`categories.${(worker.category || "mason").toLowerCase()}`)
      : rawProfession.replace(/^Master\s+/i, "");

  const availabilityText = worker.available
    ? language === "en"
      ? "Available Now"
      : "ലഭ്യമാണ്"
    : language === "en"
    ? "On Request"
    : "ആവശ്യപ്പെടുമ്പോൾ";

  const telLink = getTelLink(worker.phone);
  const whatsAppLink = getWhatsAppLink(worker.phone);

  const bioDisplay = worker.bio?.trim()
    ? worker.bio
    : language === "en"
    ? "Experienced local service provider available for direct calls, enquiries, and on-site visits."
    : "നേരിട്ടുള്ള അന്വേഷണങ്ങൾക്കും സേവനങ്ങൾക്കും ലഭ്യമായ പ്രാദേശിക വിദഗ്ദ്ധ തൊഴിലാളി.";

  const displayServices =
    worker.services && worker.services.length > 0
      ? worker.services
      : [
          language === "en"
            ? `General ${professionDisplay} Services`
            : `${professionDisplay} സേവനങ്ങൾ`,
          language === "en" ? "Repairs & Maintenance" : "അറ്റകുറ്റപ്പണികൾ",
          language === "en" ? "On-site Consultation" : "നേരിട്ടുള്ള പരിശോധന",
          language === "en" ? "Domestic & Commercial Work" : "വീട്ടുജോലികൾ",
        ];

  return (
    <>
      <div className="relative min-h-screen overflow-hidden bg-white pb-28 sm:pb-16 text-slate-900">
        {/* Angled blue background */}
        <div
          className="
            pointer-events-none
            absolute
            -left-[14%]
            -top-[20%]
            h-[120%]
            w-[65%]
            rotate-[-13deg]
            bg-gradient-to-br
            from-blue-700
            via-blue-600
            to-blue-400
            opacity-95
          "
        />

        {/* Light streak along the diagonal */}
        <div
          className="
            pointer-events-none
            absolute
            left-[48%]
            top-[-10%]
            h-[130%]
            w-[2px]
            rotate-[-12deg]
            bg-gradient-to-b
            from-transparent
            via-white/70
            to-transparent
            blur-[1px]
          "
        />

        {/* Page content */}
        <div className="relative z-10">
          {/* Navigation Bar */}
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-2 flex items-center justify-between gap-4">
            <button
              onClick={() => router.back()}
              className="inline-flex items-center gap-2.5 text-sm sm:text-base font-bold text-white hover:text-blue-100 transition-all group py-1 cursor-pointer select-none drop-shadow-xs"
              id="back-button"
            >
              <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md border border-white/30 shadow-xs flex items-center justify-center text-white group-hover:bg-white group-hover:text-primary transition-all">
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
              </div>
              <span>{language === "en" ? "Back to search" : "തിരികെ തിരയലിലേക്ക്"}</span>
            </button>

            <Link
              href="/workers"
              className="text-xs font-semibold text-white/90 hover:text-white underline-offset-4 hover:underline hidden sm:inline"
            >
              {language === "en" ? "All Local Workers" : "എല്ലാ തൊഴിലാളികളും"}
            </Link>
          </div>

          {/* Main Content Area */}
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
              {/* Left Column */}
              <div className="lg:col-span-7 xl:col-span-8 space-y-6 sm:space-y-7">
                {/* Layer 1: Main Anchor Sheet */}
                <div className="bg-white/90 backdrop-blur-lg rounded-3xl border border-white/60 shadow-lg p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6">
                    {/* Avatar Presence */}
                    <div className="relative shrink-0">
                      {worker.image ? (
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-2 border-primary/20 shadow-xs bg-slate-100">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={worker.image}
                            alt={`${displayName} - ${professionDisplay} in ${rawLocation}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-gradient-to-br from-primary/15 via-primary/5 to-slate-100 border-2 border-primary/25 flex items-center justify-center text-primary font-black text-3xl shadow-xs">
                          {initials}
                        </div>
                      )}
                      {worker.verified && (
                        <div
                          className="absolute -bottom-1.5 -right-1.5 bg-white rounded-full p-1 shadow-md border border-slate-100"
                          title="Verified Worker"
                        >
                          <BadgeCheck className="h-5 w-5 text-primary fill-primary/10" />
                        </div>
                      )}
                    </div>

                    {/* Worker Title & Metadata */}
                    <div className="flex-1 w-full text-center sm:text-left">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div>
                          <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                              {displayName}
                            </h1>
                          </div>
                          <p className="text-base sm:text-lg font-bold text-primary mt-0.5">
                            {professionDisplay}
                          </p>
                        </div>

                        {worker.verified && (
                          <div className="flex items-center justify-center sm:justify-end">
                            <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-bold px-2.5 py-1 rounded-full shadow-2xs">
                              <BadgeCheck className="h-3.5 w-3.5 text-emerald-600 fill-emerald-100" />
                              <span>{t("card.verified")}</span>
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-center sm:justify-start gap-1 text-sm font-medium text-slate-600">
                        <MapPin className="h-4 w-4 text-primary" />
                        <span>{locationDisplay}</span>
                      </div>
                    </div>
                  </div>

                  {/* Structured Key Highlights Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-6 pt-5 border-t border-slate-100 text-xs">
                    <div className="bg-white/60 border border-slate-200/60 rounded-xl p-3 text-center sm:text-left flex flex-col justify-center">
                      <span className="text-slate-500 text-[11px] font-medium flex items-center justify-center sm:justify-start gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {language === "en" ? "Location" : "സ്ഥലം"}
                      </span>
                      <span className="font-bold text-slate-800 mt-1 truncate">
                        {locationDisplay}
                      </span>
                    </div>

                    <div className="bg-white/60 border border-slate-200/60 rounded-xl p-3 text-center sm:text-left flex flex-col justify-center">
                      <span className="text-slate-500 text-[11px] font-medium flex items-center justify-center sm:justify-start gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        {language === "en" ? "Status" : "ലഭ്യത"}
                      </span>
                      <span className="font-bold text-emerald-700 mt-1 truncate">
                        {availabilityText}
                      </span>
                    </div>

                    <div className="bg-white/60 border border-slate-200/60 rounded-xl p-3 text-center sm:text-left flex flex-col justify-center">
                      <span className="text-slate-500 text-[11px] font-medium flex items-center justify-center sm:justify-start gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {language === "en" ? "Service" : "സേവനം"}
                      </span>
                      <span className="font-bold text-slate-800 mt-1 truncate">
                        {language === "en" ? "On-Site / Visits" : "വീട്ടിലെത്തി നൽകുന്നു"}
                      </span>
                    </div>

                    <div className="bg-white/60 border border-slate-200/60 rounded-xl p-3 text-center sm:text-left flex flex-col justify-center">
                      <span className="text-slate-500 text-[11px] font-medium flex items-center justify-center sm:justify-start gap-1">
                        <Shield className="h-3.5 w-3.5 text-slate-400" />
                        {language === "en" ? "Contact" : "ബന്ധപ്പെടുക"}
                      </span>
                      <span className="font-bold text-emerald-700 mt-1 truncate">
                        {language === "en" ? "100% Direct" : "നേരിട്ട് വിളിക്കാം"}
                      </span>
                    </div>
                  </div>

                  {/* About (Leave blank if unset unless provided) */}
                  {worker.bio?.trim() && (
                    <div className="mt-6 pt-6 border-t border-slate-100">
                      <h2 className="text-base font-bold text-slate-900 mb-2.5 flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-primary" />
                        <span>
                          {language === "en" ? `About ${firstName}` : `${firstName}-നെക്കുറിച്ച്`}
                        </span>
                      </h2>
                      <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                        {bioDisplay}
                      </p>
                    </div>
                  )}

                  {/* Service Area */}
                  <div className="mt-6 pt-6 border-t border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900 mb-2.5 flex items-center gap-2">
                      <Compass className="h-4 w-4 text-primary" />
                      <span>{language === "en" ? "Service Area" : "സേവന പരിധി"}</span>
                    </h3>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs sm:text-sm text-slate-700 bg-white/60 border border-slate-200/70 rounded-xl p-3.5">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-primary shrink-0" />
                        <span className="font-bold text-slate-900">
                          {language === "en"
                            ? `Serves ${locationDisplay} & nearby areas`
                            : `${locationDisplay} പരിസര പ്രദേശങ്ങളിലും സേവനം ലഭ്യമാണ്`}
                        </span>
                      </div>
                      <span className="text-slate-500 text-xs font-medium">
                        {language === "en"
                          ? "Available for doorstep & on-site visits"
                          : "വീട്ടിലെത്തി സേവനം നൽകുന്നു"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Credential & Self-Serve Fill-as-you-go Panel */}
                <WorkerCredentialsPanel
                  worker={worker}
                  isOwner={ownerStatus.isOwner}
                  onWorkerUpdated={(updated) => setWorker(updated)}
                />

                {/* Layer 2: Services Offered */}
                <div className="bg-gradient-to-br from-blue-200 via-blue-100/20 to-white border border-blue-200/90 rounded-2xl p-6 sm:p-7 shadow-2xs">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Award className="h-4 w-4 text-primary" />
                      <span>
                        {language === "en" ? "Services & Specializations" : "പ്രധാന സേവനങ്ങൾ"}
                      </span>
                    </h2>
                    <span className="text-xs font-bold text-primary bg-white border border-blue-200/80 px-2.5 py-0.5 rounded-full shadow-2xs">
                      {displayServices.length} {language === "en" ? "items" : "സേവനങ്ങൾ"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {displayServices.map((service, index) => (
                      <div
                        key={index}
                        className="flex items-center gap-3 bg-white hover:bg-slate-50 border border-blue-200/70 p-3.5 rounded-xl text-slate-900 font-semibold text-xs sm:text-sm shadow-2xs transition-colors"
                      >
                        <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                        <span className="truncate">{service}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Layer 3: Trust & Directory Guarantees */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-7 shadow-xs">
                  <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    <span>
                      {language === "en"
                        ? `Why contact ${firstName} on WorkerHub`
                        : "വിശ്വാസ്യതയുടെ കാരണങ്ങൾ"}
                    </span>
                  </h2>

                  <div className="grid sm:grid-cols-3 gap-3 text-xs sm:text-sm">
                    {worker.verified && (
                      <div className="bg-slate-50 border border-slate-200/70 p-4 rounded-xl space-y-1">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <BadgeCheck className="h-4 w-4 text-primary" />
                          <span>
                            {language === "en" ? "Phone Verified" : "നമ്പർ പരിശോധിച്ചു"}
                          </span>
                        </div>
                        <p className="text-slate-600 text-xs leading-relaxed">
                          {language === "en"
                            ? "Contact information verified for direct client connection."
                            : "നേരിട്ടുള്ള ആശയവിനിമയത്തിനായി നമ്പർ സ്ഥിരീകരിച്ചു."}
                        </p>
                      </div>
                    )}

                    <div className="bg-slate-50 border border-slate-200/70 p-4 rounded-xl space-y-1">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        <span>
                          {language === "en" ? "Zero Commission" : "കമ്മീഷൻ ഇല്ല"}
                        </span>
                      </div>
                      <p className="text-slate-600 text-xs leading-relaxed">
                        {language === "en"
                          ? "Deal directly with the worker with no hidden fees."
                          : "ഇടനിലക്കാരോ അധിക ചാർജുകളോ ഇല്ലാതെ നേരിട്ട് സംസാരിക്കാം."}
                      </p>
                    </div>

                    <div className="bg-slate-50 border border-slate-200/70 p-4 rounded-xl space-y-1">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-700" />
                        <span>
                          {language === "en" ? "Local Presence" : "പ്രാദേശിക സേവനം"}
                        </span>
                      </div>
                      <p className="text-slate-600 text-xs leading-relaxed">
                        {language === "en"
                          ? `Operating locally in ${locationDisplay} & nearby areas.`
                          : `${locationDisplay} പരിസരങ്ങളിൽ ലഭ്യമായ പ്രാദേശിക സേവനം.`}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Layer 4: Customer Reviews */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-7">
                  <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                        <Star className="h-4 w-4 text-slate-400" />
                        <span>
                          {language === "en" ? "Customer Reviews" : "ഉപഭോക്തൃ അഭിപ്രായങ്ങൾ"}
                        </span>
                        <span className="text-slate-400 font-normal">({reviews.length})</span>
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {reviews.length > 0
                          ? language === "en"
                            ? `Feedback from clients who worked with ${firstName}`
                            : "സേവനം സ്വീകരിച്ചവരുടെ അഭിപ്രായങ്ങൾ"
                          : language === "en"
                          ? "Verified reviews from local homeowners"
                          : "തദ്ദേശവാസികളുടെ പരിശോധിച്ച അഭിപ്രായങ്ങൾ"}
                      </p>
                    </div>
                    {reviews.length > 0 && displayRating > 0 && (
                      <div className="text-right">
                        <div className="text-2xl font-black text-slate-900 leading-none">
                          {displayRating.toFixed(1)}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                          out of 5.0
                        </div>
                      </div>
                    )}
                  </div>

                  {!user ? (
                    <div className="mb-6 p-3.5 sm:p-4 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
                        <span>
                          {language === "en"
                            ? "Have you hired this worker? Log in to leave a review."
                            : "ഈ തൊഴിലാളിയുടെ സേവനം ലഭിച്ചിട്ടുണ്ടോ? റിവ്യൂ നൽകാൻ ലോഗിൻ ചെയ്യുക."}
                        </span>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setAuthDialogOpen(true)}
                        className="text-xs font-bold text-primary border-primary/25 hover:bg-primary/5 hover:text-primary rounded-lg h-8 px-3.5 cursor-pointer shrink-0 w-full sm:w-auto"
                        id="login-to-review-btn"
                      >
                        {language === "en"
                          ? "Log in to leave reviews"
                          : "റിവ്യൂ നൽകാൻ ലോഗിൻ ചെയ്യുക"}
                      </Button>
                    </div>
                  ) : reviewSubmitSuccess ? (
                    <div
                      role="status"
                      className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800 font-medium flex items-center gap-2.5"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>
                        {language === "en"
                          ? "Thank you! Your review has been published."
                          : "നന്ദി! നിങ്ങളുടെ റിവ്യൂ ചേർത്തിട്ടുണ്ട്."}
                      </span>
                    </div>
                  ) : hasReviewed ? (
                    <div className="mb-6 p-3.5 sm:p-4 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center gap-2.5 text-xs text-slate-600 font-medium">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>
                        {language === "en"
                          ? "You have already reviewed this worker."
                          : "നിങ്ങൾ ഇതിനകം ഈ തൊഴിലാളിക്ക് റിവ്യൂ നൽകിയിട്ടുണ്ട്."}
                      </span>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleReviewSubmit}
                      className="mb-6 p-4 sm:p-5 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-4"
                      id="review-form"
                    >
                      <input
                        type="text"
                        name="hp_website"
                        value={reviewHp}
                        onChange={(e) => setReviewHp(e.target.value)}
                        tabIndex={-1}
                        autoComplete="off"
                        className="hidden"
                        aria-hidden="true"
                      />

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          {language === "en" ? "Write a Review" : "അഭിപ്രായം എഴുതുക"}
                        </span>
                        <div className="flex items-center gap-1" role="group" aria-label={language === "en" ? "Your Rating" : "റേറ്റിംഗ് നൽകുക"}>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setReviewRating(star)}
                              aria-label={`Rate ${star} ${star === 1 ? "star" : "stars"}`}
                              aria-pressed={reviewRating === star}
                              className="h-11 w-11 sm:h-9 sm:w-9 flex items-center justify-center rounded-lg hover:bg-amber-50 transition-colors cursor-pointer"
                            >
                              <Star
                                className={`h-5 w-5 transition-colors ${
                                  star <= reviewRating
                                    ? "text-amber-400 fill-amber-400"
                                    : "text-slate-300"
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <textarea
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          placeholder={
                            language === "en"
                              ? "Share your experience with this worker (10 to 500 characters)..."
                              : "ഈ തൊഴിലാളിയുടെ സേവനത്തെക്കുറിച്ചുള്ള നിങ്ങളുടെ അനുഭവം എഴുതുക..."
                          }
                          rows={3}
                          maxLength={500}
                          disabled={isSubmittingReview}
                          aria-label={language === "en" ? "Review comment" : "അഭിപ്രായം"}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none leading-relaxed"
                        />
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                          <span>
                            {language === "en" ? "Minimum 10 characters" : "കുറഞ്ഞത് 10 അക്ഷരങ്ങൾ"}
                          </span>
                          <span>{reviewComment.trim().length}/500</span>
                        </div>
                      </div>

                      {reviewSubmitError && (
                        <div
                          role="alert"
                          className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-lg font-medium"
                        >
                          {reviewSubmitError}
                        </div>
                      )}

                      <div className="flex justify-end">
                        <Button
                          type="submit"
                          disabled={isSubmittingReview}
                          className="h-11 sm:h-9 px-5 bg-primary hover:bg-primary/90 text-white text-xs font-bold rounded-lg cursor-pointer w-full sm:w-auto"
                          id="submit-review-btn"
                        >
                          {isSubmittingReview ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                              {language === "en" ? "Submitting..." : "സമർപ്പിക്കുന്നു..."}
                            </>
                          ) : language === "en" ? (
                            "Submit Review"
                          ) : (
                            "റിവ്യൂ സമർപ്പിക്കുക"
                          )}
                        </Button>
                      </div>
                    </form>
                  )}

                  {reviewsError ? (
                    <div
                      role="alert"
                      className="text-center py-6 px-4 border border-red-200 rounded-xl bg-red-50/70 space-y-3"
                    >
                      <p className="text-xs sm:text-sm text-red-700 font-medium">
                        {language === "en"
                          ? "Could not load reviews right now."
                          : "അഭിപ്രായങ്ങൾ ഇപ്പോൾ ലോഡ് ചെയ്യാനായില്ല."}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleRetryLoadReviews}
                        disabled={retryingReviews}
                        className="h-9 px-4 text-xs font-semibold border-red-200 text-red-700 hover:bg-red-100/70 cursor-pointer"
                      >
                        {retryingReviews
                          ? language === "en"
                            ? "Retrying..."
                            : "ശ്രമിക്കുന്നു..."
                          : language === "en"
                          ? "Retry"
                          : "വീണ്ടും ശ്രമിക്കുക"}
                      </Button>
                    </div>
                  ) : reviews.length > 0 ? (
                    <div className="space-y-5">
                      {reviews.map((review) => (
                        <div
                          key={review.id}
                          className="border-b border-slate-100 last:border-0 pb-5 last:pb-0"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs">
                                {review.author[0]}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 text-xs sm:text-sm">
                                  {review.author}
                                </div>
                                <div className="flex items-center gap-1 mt-0.5">
                                  {Array.from({ length: 5 }).map((_, i) => (
                                    <Star
                                      key={i}
                                      className={`h-3 w-3 ${
                                        i < review.rating
                                          ? "text-amber-400 fill-amber-400"
                                          : "text-slate-200 fill-slate-200"
                                      }`}
                                    />
                                  ))}
                                </div>
                              </div>
                            </div>
                            <span className="text-xs font-medium text-slate-400">
                              {new Date(review.date).toLocaleDateString("en-IN", {
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pl-12">
                            {review.comment}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-6 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                      <p className="text-xs sm:text-sm text-slate-500 font-medium">
                        {language === "en"
                          ? "No customer reviews published yet."
                          : "അഭിപ്രായങ്ങൾ ലഭ്യമല്ല."}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {language === "en"
                          ? "Be the first to leave a review after hiring."
                          : "ജോലി പൂർത്തിയായ ശേഷം ആദ്യ റിവ്യൂ നൽകുക."}
                      </p>
                    </div>
                  )}
                </div>

                {/* Mobile Claim & Report Links */}
                <div className="flex flex-col items-center sm:items-start gap-2 pt-1 pb-4 lg:hidden">
                  {!ownerStatus.isClaimed &&
                    user?.accountType === "worker" &&
                    !myWorker && (
                      <button
                        type="button"
                        onClick={() => setClaimDialogOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                        id="mobile-claim-listing-btn"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Claim this profile</span>
                      </button>
                    )}
                  <button
                    onClick={() => setReportDialogOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                    id="mobile-report-btn"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>
                      {language === "en" ? "Report this profile" : "പ്രൊഫൈൽ റിപ്പോർട്ട് ചെയ്യുക"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemovalDialogOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 hover:text-red-700 transition-colors cursor-pointer"
                    id="mobile-request-removal-btn"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {language === "en" ? "Request removal" : "നീക്കം ചെയ്യാൻ അഭ്യർത്ഥിക്കുക"}
                    </span>
                  </button>
                </div>
              </div>

              {/* Right Column: Sticky Direct Contact Panel */}
              <div className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-20 space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-md p-6 space-y-5">
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {language === "en" ? "Direct Contact" : "നേരിട്ട് വിളിക്കാം"}
                      </span>
                      <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
                        {language === "en"
                          ? `Connect with ${firstName}`
                          : `${firstName}-നെ ബന്ധപ്പെടുക`}
                      </h2>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/80">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>{language === "en" ? "Available" : "ലഭ്യം"}</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {telLink && (
                      <a
                        href={telLink}
                        onClick={() => handleContactClick("phone")}
                        className="w-full relative inline-flex items-center justify-center bg-primary hover:bg-primary/90 text-white font-bold h-12 px-6 rounded-xl shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-sm sm:text-base"
                        id="desktop-sidebar-call-btn"
                      >
                        <Phone className="h-4.5 w-4.5 text-white absolute left-5 shrink-0" />
                        <span>{language === "en" ? "Call Now" : "ഇപ്പോൾ വിളിക്കുക"}</span>
                      </a>
                    )}

                    {whatsAppLink && (
                      <a
                        href={whatsAppLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleContactClick("whatsapp")}
                        className="w-full relative inline-flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-12 px-6 rounded-xl shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-sm sm:text-base"
                        id="desktop-sidebar-whatsapp-btn"
                      >
                        <MessageSquare className="h-4.5 w-4.5 text-white absolute left-5 shrink-0" />
                        <span>
                          {language === "en" ? "Chat on WhatsApp" : "വാട്സ്ആപ്പിൽ സംസാരിക്കുക"}
                        </span>
                      </a>
                    )}

                    {ownerStatus.isClaimed &&
                      ownerStatus.ownerId &&
                      (!user || user.id !== ownerStatus.ownerId) && (
                        <button
                          type="button"
                          onClick={handleStartDirectMessage}
                          disabled={startingDm}
                          className="w-full relative inline-flex items-center justify-center bg-slate-900 hover:bg-slate-800 text-white font-bold h-12 px-6 rounded-xl shadow-xs transition-all cursor-pointer text-sm"
                          id="desktop-sidebar-message-btn"
                        >
                          <MessageSquare className="h-4 w-4 text-white absolute left-5 shrink-0" />
                          <span>{startingDm ? "Opening chat..." : "Direct Message"}</span>
                        </button>
                      )}

                    {dmError && (
                      <p className="text-xs text-red-600 font-medium">{dmError}</p>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-2 text-xs text-slate-600 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>
                        {language === "en"
                          ? "Direct calling - No agency markup"
                          : "നേരിട്ട് വിളിക്കാം - കമ്മീഷൻ ഇല്ല"}
                      </span>
                    </div>
                    {worker.verified && (
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>
                          {language === "en"
                            ? "Verified phone & local credentials"
                            : "പരിശോധിച്ച ഫോൺ നമ്പർ"}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>
                        {language === "en"
                          ? "Pay worker directly after completion"
                          : "ജോലിക്ക് ശേഷം നേരിട്ട് പണം നൽകുക"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 text-xs text-slate-600 flex items-center gap-3 shadow-xs">
                  <Zap className="h-5 w-5 text-primary shrink-0" />
                  <span>
                    {language === "en"
                      ? "WorkerHub is 100% free for community members and workers."
                      : "വർക്കർഹബ്ബ് തികച്ചും സൗജന്യമായ പ്രാദേശിക സേവന പ്ലാറ്റ്‌ഫോമാണ്."}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-2.5 pt-1">
                  {!ownerStatus.isClaimed &&
                    user?.accountType === "worker" &&
                    !myWorker && (
                      <button
                        type="button"
                        onClick={() => setClaimDialogOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                        id="desktop-claim-listing-btn"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Claim this profile</span>
                      </button>
                    )}
                  <button
                    onClick={() => setReportDialogOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                    id="desktop-report-btn"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>
                      {language === "en" ? "Report this profile" : "പ്രൊഫൈൽ റിപ്പോർട്ട് ചെയ്യുക"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemovalDialogOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 hover:text-red-700 transition-colors cursor-pointer"
                    id="desktop-request-removal-btn"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {language === "en" ? "Request removal" : "നീക്കം ചെയ്യാൻ അഭ്യർത്ഥിക്കുക"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Contact Bar (Mobile First) */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200/90 p-3 px-4 z-50 sm:hidden flex items-center gap-2.5 shadow-lg">
        {telLink && (
          <a
            href={telLink}
            onClick={() => handleContactClick("phone")}
            className="flex-1 relative inline-flex items-center justify-center bg-primary hover:bg-primary/90 text-white font-bold h-12 px-4 rounded-xl text-sm shadow-sm active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
            id="profile-contact-btn-mobile"
          >
            <Phone className="h-4 w-4 text-white absolute left-4 shrink-0" />
            <span>{language === "en" ? "Call Now" : "ഇപ്പോൾ വിളിക്കുക"}</span>
          </a>
        )}

        {whatsAppLink && (
          <a
            href={whatsAppLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => handleContactClick("whatsapp")}
            className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold h-12 px-4 rounded-xl shadow-sm active:scale-[0.98] transition-all shrink-0 whitespace-nowrap cursor-pointer text-sm"
            title="WhatsApp"
            id="profile-whatsapp-btn-mobile"
          >
            <MessageSquare className="h-4.5 w-4.5 text-white shrink-0" />
            <span>WhatsApp</span>
          </a>
        )}

        {ownerStatus.isClaimed &&
          ownerStatus.ownerId &&
          (!user || user.id !== ownerStatus.ownerId) && (
            <button
              type="button"
              onClick={handleStartDirectMessage}
              disabled={startingDm}
              className="inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold h-12 px-3.5 rounded-xl shadow-sm active:scale-[0.98] transition-all shrink-0 whitespace-nowrap cursor-pointer text-xs"
              id="profile-message-btn-mobile"
            >
              <MessageSquare className="h-4 w-4 text-white shrink-0" />
              <span>{startingDm ? "..." : "Message"}</span>
            </button>
          )}
      </div>

      {/* Report Profile Dialog */}
      <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
        <DialogContent className="sm:max-w-md p-5 sm:p-6 rounded-2xl bg-white">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-rose-500" />
              <span>
                {language === "en" ? "Report Worker Profile" : "പ്രൊഫൈൽ റിപ്പോർട്ട് ചെയ്യുക"}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 leading-relaxed">
              {language === "en"
                ? `Let us know if ${displayName}'s listing contains incorrect details, inactive phone numbers, or inappropriate content.`
                : `${displayName}-ൻ്റെ പ്രൊഫൈലിൽ തെറ്റായ വിവരങ്ങളോ പ്രവർത്തനരഹിതമായ നമ്പറുകളോ ഉണ്ടെങ്കിൽ ഞങ്ങളെ അറിയിക്കുക.`}
            </DialogDescription>
          </DialogHeader>

          {reportSubmitted ? (
            <div className="py-6 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                <Check className="h-6 w-6" />
              </div>
              <p className="font-bold text-sm text-slate-900">
                {language === "en" ? "Report Submitted" : "റിപ്പോർട്ട് സമർപ്പിച്ചു"}
              </p>
              <p className="text-xs text-slate-500">
                {language === "en"
                  ? "Thank you. Our moderation team will review this listing shortly."
                  : "നന്ദി. ഞങ്ങളുടെ ടീം ഈ പ്രൊഫൈൽ പരിശോധിക്കുന്നതാണ്."}
              </p>
            </div>
          ) : (
            <form onSubmit={handleReportSubmit} className="space-y-4 mt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {language === "en" ? "Reason for report" : "റിപ്പോർട്ട് ചെയ്യാനുള്ള കാരണം"}
                </label>
                <textarea
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder={
                    language === "en"
                      ? "e.g. Phone number doesn't connect, worker no longer in this area..."
                      : "ഉദാ: ഫോൺ നമ്പർ ലഭ്യമല്ല, ഈ പ്രദേശത്ത് ഇപ്പോൾ ലഭ്യമല്ല..."
                  }
                  required
                  rows={4}
                  className="w-full text-xs sm:text-sm p-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none text-slate-800 placeholder:text-slate-400"
                />
              </div>

              <DialogFooter className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setReportDialogOpen(false)}
                  className="text-xs font-semibold rounded-lg h-9 px-4 cursor-pointer"
                >
                  {language === "en" ? "Cancel" : "റദ്ദാക്കുക"}
                </Button>
                <Button
                  type="submit"
                  disabled={!reportReason.trim() || isSubmittingReport}
                  size="sm"
                  className="text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg h-9 px-4 cursor-pointer"
                >
                  {isSubmittingReport ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : language === "en" ? (
                    "Submit Report"
                  ) : (
                    "റിപ്പോർട്ട് നൽകുക"
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AuthDialog
        open={authDialogOpen}
        onOpenChange={setAuthDialogOpen}
        initialMode="login"
        contextReason="write_review"
      />

      <RequestRemovalDialog
        open={removalDialogOpen}
        onOpenChange={setRemovalDialogOpen}
        workerId={worker.id}
        workerName={worker.name}
      />

      <ClaimWorkerDialog
        open={claimDialogOpen}
        onOpenChange={setClaimDialogOpen}
        workerId={worker.id}
        workerName={worker.name}
        onClaimed={() => {
          setOwnerStatus({
            isClaimed: true,
            isOwner: true,
            ownerId: user?.id ?? null,
          });
          void refreshMyWorker?.();
        }}
      />
    </>
  );
}
