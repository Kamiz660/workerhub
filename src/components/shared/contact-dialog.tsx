"use client";

import { useState } from "react";
import { Mail, Loader2, CheckCircle2, Send } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/context/language-context";
import { SUPPORT_EMAIL } from "@/lib/constants";

interface ContactDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ContactDialog({ open, onOpenChange }: ContactDialogProps) {
  const { language } = useLanguage();
  const [contactInfo, setContactInfo] = useState("");
  const [message, setMessage] = useState("");
  const [hpWebsite, setHpWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const resetForm = () => {
    setContactInfo("");
    setMessage("");
    setHpWebsite("");
    setSubmitting(false);
    setError(null);
    setSubmitted(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (!nextOpen) {
      resetForm();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedContact = contactInfo.trim();
    const trimmedMessage = message.trim();

    if (trimmedContact.length < 3) {
      setError(
        language === "en"
          ? "Please enter your email or phone number."
          : "ദയവായി നിങ്ങളുടെ ഇമെയിൽ അല്ലെങ്കിൽ ഫോൺ നമ്പർ നൽകുക."
      );
      return;
    }

    if (trimmedMessage.length < 5) {
      setError(
        language === "en"
          ? "Please write a short message (at least 5 characters)."
          : "ദയവായി കുറഞ്ഞത് 5 അക്ഷരങ്ങളുള്ള സന്ദേശം എഴുതുക."
      );
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const sourcePage =
        typeof window !== "undefined" ? window.location.pathname : "/";
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactInfo: trimmedContact,
          message: trimmedMessage,
          sourcePage,
          hp_website: hpWebsite,
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof body?.error === "string"
            ? body.error
            : language === "en"
            ? "Could not send message. Please try again."
            : "സന്ദേശം അയക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക."
        );
        return;
      }

      setSubmitted(true);
    } catch {
      setError(
        language === "en"
          ? "Network error. Please try again."
          : "നെറ്റ്‌വർക്ക് പിശക്. വീണ്ടും ശ്രമിക്കുക."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-xl">
        <DialogHeader className="text-left">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-2">
            <Mail className="h-5 w-5" />
          </div>
          <DialogTitle className="text-lg font-extrabold text-slate-900">
            {language === "en" ? "Contact WorkerHub" : "ഞങ്ങളെ ബന്ധപ്പെടുക"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-600 leading-relaxed">
            {language === "en"
              ? `Send us a message or email ${SUPPORT_EMAIL} directly.`
              : `നിങ്ങളുടെ സന്ദേശം ഇവിടെ അയക്കാം അല്ലെങ്കിൽ ${SUPPORT_EMAIL} വിലാസത്തിൽ ബന്ധപ്പെടാം.`}
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="py-4 space-y-4">
            <div
              role="status"
              className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-4 text-sm font-medium flex items-start gap-2.5"
            >
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  {language === "en" ? "Message received!" : "സന്ദേശം ലഭിച്ചു!"}
                </p>
                <p className="text-xs text-emerald-700 mt-1">
                  {language === "en"
                    ? "Thank you for reaching out. We will get back to you soon."
                    : "നിങ്ങളുടെ സന്ദേശത്തിന് നന്ദി. ഞങ്ങൾ ഉടൻ മറുപടി നൽകുന്നതാണ്."}
                </p>
              </div>
            </div>
            <Button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="w-full h-11 rounded-xl font-bold cursor-pointer"
            >
              {language === "en" ? "Close" : "അടയ്ക്കുക"}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <input
              type="text"
              name="hp_website"
              value={hpWebsite}
              onChange={(e) => setHpWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            <div>
              <label
                htmlFor="contact-info-input"
                className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5"
              >
                {language === "en"
                  ? "Your Email or Phone"
                  : "നിങ്ങളുടെ ഇമെയിൽ / ഫോൺ നമ്പർ"}
              </label>
              <Input
                id="contact-info-input"
                type="text"
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder={
                  language === "en"
                    ? "name@example.com or 10-digit phone"
                    : "name@example.com അല്ലെങ്കിൽ ഫോൺ നമ്പർ"
                }
                maxLength={150}
                required
                disabled={submitting}
                className="h-11 rounded-xl border-slate-200 bg-slate-50/60 focus:bg-white text-sm text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="contact-message-input"
                className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5"
              >
                {language === "en" ? "Message" : "സന്ദേശം"}
              </label>
              <textarea
                id="contact-message-input"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  language === "en"
                    ? "How can we help you?"
                    : "നിങ്ങളുടെ ആവശ്യം അല്ലെങ്കിൽ നിർദ്ദേശം ഇവിടെ എഴുതുക..."
                }
                rows={4}
                maxLength={2000}
                required
                disabled={submitting}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none leading-relaxed"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-xl font-medium"
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl font-bold cursor-pointer inline-flex items-center justify-center gap-2"
              id="contact-submit-btn"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{language === "en" ? "Sending..." : "അയക്കുന്നു..."}</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>{language === "en" ? "Send Message" : "സന്ദേശം അയക്കുക"}</span>
                </>
              )}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
