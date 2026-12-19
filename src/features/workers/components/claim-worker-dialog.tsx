"use client";

import React, { useState } from "react";
import { ShieldCheck, Phone, Loader2, CheckCircle2, HelpCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  checkWorkerPhoneMatchesForOtp,
  normalizeIndianMobile,
  submitWorkerClaimRequest,
  verifyAndClaimWorkerWithOtp,
} from "@/lib/workers-api";
import { sendPhoneOtp, verifyPhoneOtp } from "@/features/auth/auth-service";

interface ClaimWorkerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workerId: string;
  workerName: string;
  onClaimed: () => void;
}

export function ClaimWorkerDialog({
  open,
  onOpenChange,
  workerId,
  workerName,
  onClaimed,
}: ClaimWorkerDialogProps) {
  const [step, setStep] = useState<"phone" | "otp" | "admin" | "done">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const reset = () => {
    setStep("phone");
    setPhone("");
    setOtp("");
    setDetails("");
    setLoading(false);
    setError(null);
    setStatusMessage(null);
  };

  const handleOpenChange = (next: boolean) => {
    onOpenChange(next);
    if (!next) reset();
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);

    const normalized = normalizeIndianMobile(phone);
    if (!/^[6-9]\d{9}$/.test(normalized)) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    setLoading(true);
    try {
      const check = await checkWorkerPhoneMatchesForOtp(workerId, normalized);
      if (check.alreadyClaimed) {
        setError("This profile has already been claimed.");
        return;
      }
      if (!check.matches) {
        setError(
          "This number does not match the number listed on the profile. You can request admin-assisted verification instead."
        );
        setStep("admin");
        return;
      }

      const otpResult = await sendPhoneOtp(`+91${normalized}`);
      if (!otpResult.success) {
        setError(
          "SMS OTP is unavailable right now. Please submit an admin-assisted claim request below."
        );
        setStep("admin");
        return;
      }

      setStep("otp");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not check phone number."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);

    const normalized = normalizeIndianMobile(phone);
    if (!otp.trim()) {
      setError("Please enter the verification code.");
      return;
    }

    setLoading(true);
    try {
      const verifyResult = await verifyPhoneOtp(`+91${normalized}`, otp);
      if (!verifyResult.success) {
        setError(verifyResult.error || "Invalid or expired OTP code.");
        return;
      }

      await verifyAndClaimWorkerWithOtp(workerId, normalized);
      setStatusMessage(
        "Phone verified! This worker profile is now linked to your account."
      );
      setStep("done");
      onClaimed();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not complete profile claim."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAdminClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);

    const normalized = normalizeIndianMobile(phone);
    if (!/^[6-9]\d{9}$/.test(normalized)) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    setLoading(true);
    try {
      const res = await submitWorkerClaimRequest(workerId, normalized, details);
      setStatusMessage(res.message);
      setStep("done");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit claim request."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Claim {workerName}&apos;s Listing
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Verify ownership with the phone number registered on this listing, or request admin assistance.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-xl font-medium">
            {error}
          </div>
        )}

        {step === "phone" && (
          <form onSubmit={handleSendOtp} className="space-y-4 mt-1">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Registered 10-digit mobile number
              </label>
              <div className="relative">
                <Phone className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  required
                  className="h-11 pl-9 rounded-xl"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl font-bold cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Checking...
                </>
              ) : (
                "Send OTP to Verify"
              )}
            </Button>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep("admin");
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary cursor-pointer pt-1"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Changed number or need admin help?
            </button>
          </form>
        )}

        {step === "otp" && (
          <form onSubmit={handleVerifyOtp} className="space-y-4 mt-1">
            <p className="text-xs text-slate-600">
              Enter the 6-digit OTP sent to <strong>+91 {normalizeIndianMobile(phone)}</strong>.
            </p>
            <Input
              type="text"
              inputMode="numeric"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="123456"
              required
              className="h-11 rounded-xl text-center tracking-widest font-bold"
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep("phone")}
                className="h-11 rounded-xl cursor-pointer"
              >
                Back
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="flex-1 h-11 rounded-xl font-bold cursor-pointer"
              >
                {loading ? "Verifying..." : "Verify & Claim"}
              </Button>
            </div>
          </form>
        )}

        {step === "admin" && (
          <form onSubmit={handleAdminClaimSubmit} className="space-y-4 mt-1">
            <p className="text-xs text-slate-600">
              Submit your current phone number and details. An admin will verify your identity and link this listing.
            </p>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Your 10-digit Mobile Number
              </label>
              <Input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                required
                className="h-11 rounded-xl"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Verification Details (Optional)
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="e.g. Old number changed, or details matching your listing..."
                rows={3}
                maxLength={500}
                className="w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setError(null);
                  setStep("phone");
                }}
                className="h-11 rounded-xl cursor-pointer"
              >
                Back
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="flex-1 h-11 rounded-xl font-bold cursor-pointer"
              >
                {loading ? "Submitting..." : "Request Admin Claim"}
              </Button>
            </div>
          </form>
        )}

        {step === "done" && (
          <div className="py-4 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-900">{statusMessage}</p>
            <Button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="w-full h-11 rounded-xl font-bold cursor-pointer"
            >
              Done
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
