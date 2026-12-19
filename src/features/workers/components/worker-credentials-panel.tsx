"use client";

import React, { useState } from "react";
import {
  Award,
  Briefcase,
  Languages,
  IndianRupee,
  Edit3,
  Check,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateWorkerCredentials } from "@/lib/workers-api";
import { EVENTS } from "@/lib/constants";
import type { Worker } from "@/lib/types";

interface WorkerCredentialsPanelProps {
  worker: Worker;
  isOwner: boolean;
  onWorkerUpdated: (updated: Worker) => void;
}

export function WorkerCredentialsPanel({
  worker,
  isOwner,
  onWorkerUpdated,
}: WorkerCredentialsPanelProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const [profession, setProfession] = useState(worker.profession || "");
  const [location, setLocation] = useState(worker.location || "");
  const [experience, setExperience] = useState(
    worker.experience !== null && worker.experience !== undefined
      ? String(worker.experience)
      : ""
  );
  const [hourlyRate, setHourlyRate] = useState(
    worker.hourlyRate !== null && worker.hourlyRate !== undefined
      ? String(worker.hourlyRate)
      : ""
  );
  const [bio, setBio] = useState(worker.bio || "");
  const [servicesText, setServicesText] = useState(
    (worker.services ?? []).join(", ")
  );
  const [certificationsText, setCertificationsText] = useState(
    (worker.certifications ?? []).join(", ")
  );
  const [highlightsText, setHighlightsText] = useState(
    (worker.workHighlights ?? []).join("\n")
  );
  const [languagesText, setLanguagesText] = useState(
    (worker.languages ?? []).join(", ")
  );
  const [available, setAvailable] = useState(worker.available);

  const hasExperience = worker.experience !== null && worker.experience > 0;
  const hasRate = worker.hourlyRate !== null && worker.hourlyRate > 0;
  const certifications = worker.certifications ?? [];
  const highlights = worker.workHighlights ?? [];
  const languages = worker.languages ?? [];

  const hasAnyCredential =
    hasExperience ||
    hasRate ||
    certifications.length > 0 ||
    highlights.length > 0 ||
    languages.length > 0;

  if (!hasAnyCredential && !isOwner) {
    return null;
  }

  const splitCommaList = (raw: string): string[] =>
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const splitLineList = (raw: string): string[] =>
    raw
      .split(/\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSavedNotice(false);
    setSaving(true);

    try {
      const parsedExp = experience.trim() ? Number(experience.trim()) : null;
      const parsedRate = hourlyRate.trim() ? Number(hourlyRate.trim()) : null;

      const updated = await updateWorkerCredentials(worker.id, {
        profession: profession.trim(),
        location: location.trim() || worker.location,
        experience:
          parsedExp !== null && !Number.isNaN(parsedExp) ? parsedExp : null,
        hourlyRate:
          parsedRate !== null && !Number.isNaN(parsedRate) ? parsedRate : null,
        available,
        bio: bio.trim(),
        services: splitCommaList(servicesText),
        certifications: splitCommaList(certificationsText),
        workHighlights: splitLineList(highlightsText),
        languages: splitCommaList(languagesText),
      });

      onWorkerUpdated(updated);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(EVENTS.WORKER_UPDATED));
      }
      setEditing(false);
      setSavedNotice(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save credentials."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-7 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Award className="h-4.5 w-4.5 text-primary" />
            <span>Credentials & Background</span>
          </h2>
          {isOwner && (
            <p className="text-xs text-slate-500 mt-0.5">
              Fill out what you know and leave the rest blank. You can update anytime.
            </p>
          )}
        </div>

        {isOwner && (
          <Button
            type="button"
            variant={editing ? "outline" : "default"}
            size="sm"
            onClick={() => {
              setEditing((prev) => !prev);
              setError(null);
              setSavedNotice(false);
            }}
            className="h-9 px-3.5 rounded-xl text-xs font-bold cursor-pointer gap-1.5"
          >
            {editing ? (
              <>
                <X className="h-3.5 w-3.5" />
                Cancel
              </>
            ) : (
              <>
                <Edit3 className="h-3.5 w-3.5" />
                Edit Credentials
              </>
            )}
          </Button>
        )}
      </div>

      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-3.5 py-2.5 rounded-xl font-medium flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-600 shrink-0" />
          Credentials saved to your public profile.
        </div>
      )}

      {editing && isOwner ? (
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-xl font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Trade Title / Role (Optional)
              </label>
              <Input
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                placeholder="e.g. Licensed House Electrician"
                className="h-11 rounded-xl"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Town / Locality
              </label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Koothattukulam"
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Years of Experience (Leave blank if unsure)
              </label>
              <Input
                type="number"
                min={0}
                max={70}
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="e.g. 5"
                className="h-11 rounded-xl"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Starting Rate ₹/hr (Optional)
              </label>
              <Input
                type="number"
                min={0}
                max={50000}
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                placeholder="e.g. 400"
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Certifications / Licenses (Comma separated, optional)
            </label>
            <Input
              value={certificationsText}
              onChange={(e) => setCertificationsText(e.target.value)}
              placeholder="e.g. Wireman License, ITI Electrical"
              className="h-11 rounded-xl"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Past Work Highlights (One per line, optional)
            </label>
            <textarea
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              placeholder="e.g. Full 3BHK rewiring in Koothattukulam&#10;Inverter & solar backup installations"
              rows={3}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Languages Spoken (Comma separated, optional)
            </label>
            <Input
              value={languagesText}
              onChange={(e) => setLanguagesText(e.target.value)}
              placeholder="e.g. Malayalam, English, Hindi"
              className="h-11 rounded-xl"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Services Offered (Comma separated, optional)
            </label>
            <Input
              value={servicesText}
              onChange={(e) => setServicesText(e.target.value)}
              placeholder="e.g. House Wiring, Fan & Light Fitting, MCB Repair"
              className="h-11 rounded-xl"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              About Your Experience (Optional)
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share what kind of work you specialize in..."
              rows={3}
              maxLength={1000}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Currently available for new local jobs
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="submit"
              disabled={saving}
              className="h-11 px-5 rounded-xl font-bold cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                "Save Credentials"
              )}
            </Button>
          </div>
        </form>
      ) : hasAnyCredential ? (
        <div className="space-y-4">
          {(hasExperience || hasRate || languages.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {hasExperience && (
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                  <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                    Experience
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    {worker.experience}+ years
                  </div>
                </div>
              )}

              {hasRate && (
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                  <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                    <IndianRupee className="h-3.5 w-3.5 text-slate-400" />
                    Rate
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    ₹{worker.hourlyRate}/hr
                  </div>
                </div>
              )}

              {languages.length > 0 && (
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                  <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                    <Languages className="h-3.5 w-3.5 text-slate-400" />
                    Languages
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    {languages.join(", ")}
                  </div>
                </div>
              )}
            </div>
          )}

          {certifications.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Certifications & Licenses
              </h3>
              <div className="flex flex-wrap gap-2">
                {certifications.map((cert, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-900 border border-blue-200/80 px-3 py-1.5 rounded-xl text-xs font-semibold"
                  >
                    <Award className="h-3.5 w-3.5 text-primary" />
                    {cert}
                  </span>
                ))}
              </div>
            </div>
          )}

          {highlights.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Past Work Highlights
              </h3>
              <ul className="space-y-1.5">
                {highlights.map((item, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs sm:text-sm text-slate-700"
                  >
                    <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-4 text-xs text-slate-600">
          Your credentials are currently blank. Click <strong>Edit Credentials</strong> to add your experience, licenses, past work, or rates whenever you are ready.
        </div>
      )}
    </div>
  );
}
