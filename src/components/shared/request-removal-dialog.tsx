"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/context/language-context";
import { normalizeIndianMobile } from "@/lib/contact";

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

type RemovalDialogStep = "confirm_owner" | "not_owner" | "form" | "submitted";

export interface RequestRemovalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workerId: string;
  workerName: string;
}

export function RequestRemovalDialog({
  open,
  onOpenChange,
  workerId,
  workerName,
}: RequestRemovalDialogProps) {
  const { language } = useLanguage();
  const isMl = language === "ml";

  const [step, setStep] = useState<RemovalDialogStep>("confirm_owner");
  const [phone, setPhone] = useState("");
  const [details, setDetails] = useState("");
  const [hpWebsite, setHpWebsite] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);

  function resetState() {
    setStep("confirm_owner");
    setPhone("");
    setDetails("");
    setHpWebsite("");
    setErrorMessage(null);
    setIsSubmitting(false);
  }

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (!open) {
      resetState();
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      resetState();
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const normalized = normalizeIndianMobile(phone);
    if (!INDIAN_MOBILE_REGEX.test(normalized)) {
      setErrorMessage(
        isMl
          ? "ദയവായി സാധുവായ 10 അക്ക ഇന്ത്യൻ മൊബൈൽ നമ്പർ നൽകുക."
          : "Please enter a valid 10-digit Indian mobile number."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/removal-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workerId,
          phone: phone.trim(),
          details: details.trim(),
          hp_website: hpWebsite,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        success?: boolean;
      } | null;

      if (!response.ok) {
        setErrorMessage(
          payload?.error ||
            (isMl
              ? "അഭ്യർത്ഥന അയയ്ക്കാനായില്ല. ദയവായി വീണ്ടും ശ്രമിക്കുക."
              : "Could not submit your request. Please try again.")
        );
        return;
      }

      setStep("submitted");
    } catch {
      setErrorMessage(
        isMl
          ? "നെറ്റ്‌വർക്ക് പിശക്. ദയവായി വീണ്ടും ശ്രമിക്കുക."
          : "Network error. Please check your connection and try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        {step === "confirm_owner" && (
          <>
            <DialogHeader>
              <DialogTitle
                className={`flex items-center gap-2 text-lg font-bold text-slate-900 ${
                  isMl ? "leading-relaxed" : ""
                }`}
              >
                <Trash2 className="h-5 w-5 text-red-600 shrink-0" />
                <span>
                  {isMl
                    ? "ഇത് നിങ്ങളുടെ പ്രൊഫൈൽ ആണോ?"
                    : "Is this your profile?"}
                </span>
              </DialogTitle>
              <DialogDescription
                className={`text-slate-600 ${isMl ? "leading-relaxed" : ""}`}
              >
                {isMl
                  ? `${workerName} എന്ന പ്രൊഫൈലിലെ വ്യക്തിക്ക് മാത്രമേ ഇത് നീക്കം ചെയ്യാൻ അഭ്യർത്ഥിക്കാനാകൂ.`
                  : `Only the person listed on ${workerName}'s profile can request removal.`}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-2 gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep("not_owner")}
                className="flex-1 rounded-xl"
              >
                {isMl ? "അല്ല" : "No"}
              </Button>
              <Button
                type="button"
                onClick={() => setStep("form")}
                className="flex-1 rounded-xl bg-red-600 hover:bg-red-700 text-white"
              >
                {isMl ? "അതെ" : "Yes"}
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "not_owner" && (
          <>
            <DialogHeader>
              <DialogTitle
                className={`text-lg font-bold text-slate-900 ${
                  isMl ? "leading-relaxed" : ""
                }`}
              >
                {isMl ? "നീക്കം ചെയ്യാൻ അഭ്യർത്ഥിക്കുക" : "Request removal"}
              </DialogTitle>
              <DialogDescription
                className={`text-slate-600 pt-1 ${isMl ? "leading-relaxed" : ""}`}
              >
                {isMl
                  ? "പ്രൊഫൈൽ ഉടമയ്ക്ക് മാത്രമേ നീക്കം ചെയ്യാൻ അഭ്യർത്ഥിക്കാനാകൂ."
                  : "Only the profile owner can request removal."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-2">
              <Button
                type="button"
                onClick={() => handleOpenChange(false)}
                className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white"
              >
                {isMl ? "അടയ്ക്കുക" : "Close"}
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "form" && (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <DialogHeader>
              <DialogTitle
                className={`flex items-center gap-2 text-lg font-bold text-slate-900 ${
                  isMl ? "leading-relaxed" : ""
                }`}
              >
                <Trash2 className="h-5 w-5 text-red-600 shrink-0" />
                <span>
                  {isMl
                    ? "പ്രൊഫൈൽ നീക്കം ചെയ്യാൻ അഭ്യർത്ഥിക്കുക"
                    : "Request profile removal"}
                </span>
              </DialogTitle>
              <DialogDescription
                className={`text-slate-600 ${isMl ? "leading-relaxed" : ""}`}
              >
                {isMl
                  ? "നിങ്ങളുടെ മൊബൈൽ നമ്പർ നൽകുക. പരിശോധിച്ച് ഈ പ്രൊഫൈൽ നീക്കം ചെയ്യാൻ ഞങ്ങൾ ഉടൻ ബന്ധപ്പെടും."
                  : "Submit your phone number. We will contact you shortly to verify and remove this listing."}
              </DialogDescription>
            </DialogHeader>

            <input
              type="text"
              name="hp_website"
              value={hpWebsite}
              onChange={(e) => setHpWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="sr-only"
            />

            <div className="space-y-1.5">
              <label
                htmlFor="removal-phone"
                className={`block text-xs font-semibold text-slate-700 ${
                  isMl ? "leading-relaxed" : ""
                }`}
              >
                {isMl ? "ഫോൺ നമ്പർ" : "Phone number"}{" "}
                <span className="text-red-500">*</span>
              </label>
              <Input
                id="removal-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={isMl ? "ഉദാ. 98460 12345" : "e.g. 98460 12345"}
                disabled={isSubmitting}
                className="h-10 rounded-xl border-slate-200 bg-white px-3 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="removal-details"
                className={`block text-xs font-semibold text-slate-700 ${
                  isMl ? "leading-relaxed" : ""
                }`}
              >
                {isMl ? "വിവരങ്ങൾ (നിർബന്ധമില്ല)" : "Details (optional)"}
              </label>
              <textarea
                id="removal-details"
                rows={3}
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={
                  isMl
                    ? "കൂടുതൽ വിവരങ്ങൾ ഉണ്ടെങ്കിൽ ചേർക്കുക"
                    : "Optional note for our team"
                }
                disabled={isSubmitting}
                className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className={isMl ? "leading-relaxed" : ""}>
                  {errorMessage}
                </span>
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => {
                  setErrorMessage(null);
                  setStep("confirm_owner");
                }}
                className="rounded-xl"
              >
                {isMl ? "പിന്നോട്ട്" : "Back"}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-red-600 hover:bg-red-700 text-white"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                    <span>{isMl ? "അയയ്ക്കുന്നു..." : "Submitting..."}</span>
                  </>
                ) : (
                  <span>{isMl ? "അഭ്യർത്ഥന അയയ്ക്കുക" : "Submit request"}</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}

        {step === "submitted" && (
          <>
            <div className="py-4 text-center space-y-2.5">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <DialogTitle
                className={`text-base font-bold text-slate-900 ${
                  isMl ? "leading-relaxed" : ""
                }`}
              >
                {isMl ? "അഭ്യർത്ഥന ലഭിച്ചു" : "Request received"}
              </DialogTitle>
              <DialogDescription
                className={`text-sm text-slate-600 ${
                  isMl ? "leading-relaxed" : ""
                }`}
              >
                {isMl
                  ? "അഭ്യർത്ഥന ലഭിച്ചു. പരിശോധിച്ച് ഈ പ്രൊഫൈൽ നീക്കം ചെയ്യാൻ ഞങ്ങൾ നിങ്ങളെ ഉടൻ ബന്ധപ്പെടും."
                  : "We received your request and will contact you shortly to verify and remove this listing."}
              </DialogDescription>
            </div>
            <DialogFooter>
              <Button
                type="button"
                onClick={() => handleOpenChange(false)}
                className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white"
              >
                {isMl ? "പൂർത്തിയായി" : "Done"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
