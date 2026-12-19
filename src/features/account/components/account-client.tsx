"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  User,
  Briefcase,
  MessageSquare,
  ShieldCheck,
  Award,
  PlusCircle,
  ArrowRight,
  LogOut,
  CheckCircle2,
  Clock,
  Loader2,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";
import { AuthDialog, type SignupIntent } from "@/components/shared/auth-dialog";
import { EVENTS } from "@/lib/constants";
import { getMyJobPosts, getMyJobReplies } from "@/lib/jobs-api";
import type { JobPost, JobReply, Worker } from "@/lib/types";

function getCredentialCompletion(worker: Worker): {
  filled: number;
  total: number;
  missing: string[];
} {
  const checks = [
    { label: "Experience", ok: worker.experience !== null && worker.experience > 0 },
    { label: "Hourly Rate", ok: worker.hourlyRate !== null && worker.hourlyRate > 0 },
    { label: "About / Bio", ok: Boolean(worker.bio?.trim()) },
    { label: "Certifications", ok: (worker.certifications?.length ?? 0) > 0 },
    { label: "Past Work Highlights", ok: (worker.workHighlights?.length ?? 0) > 0 },
    { label: "Languages", ok: (worker.languages?.length ?? 0) > 0 },
  ];
  const filled = checks.filter((c) => c.ok).length;
  return {
    filled,
    total: checks.length,
    missing: checks.filter((c) => !c.ok).map((c) => c.label),
  };
}

export function AccountClient() {
  const { user, loading, myWorker, logout } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authIntent, setAuthIntent] = useState<SignupIntent>("customer");

  const [myPosts, setMyPosts] = useState<JobPost[]>([]);
  const [myReplies, setMyReplies] = useState<JobReply[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const load = async () => {
      await Promise.resolve();
      if (!active) return;
      setLoadingActivity(true);
      try {
        if (user.accountType === "customer") {
          const posts = await getMyJobPosts(user.id);
          if (active) setMyPosts(posts);
        } else {
          const replies = await getMyJobReplies(user.id);
          if (active) setMyReplies(replies);
        }
      } catch {
        // Non-blocking
      } finally {
        if (active) setLoadingActivity(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [user]);

  const openListYourself = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(EVENTS.OPEN_ADD_WORKER_MODAL));
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <div className="min-h-screen bg-slate-50">
          {/* Mobile Logged Out */}
          <div className="sm:hidden px-4 py-8 space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
                <User className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-slate-900">
                  Your WorkerHub Account
                </h1>
                <p className="text-xs text-slate-600 mt-1">
                  Sign up as a Customer to post jobs, or as a Service Provider to list your credentials and reply to local jobs.
                </p>
              </div>
              <div className="space-y-2.5 pt-1">
                <Button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthIntent("customer");
                    setAuthOpen(true);
                  }}
                  className="w-full h-11 rounded-xl font-bold cursor-pointer"
                >
                  Sign Up as Customer
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthIntent("worker");
                    setAuthOpen(true);
                  }}
                  className="w-full h-11 rounded-xl font-bold cursor-pointer"
                >
                  Sign Up as Service Provider
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthOpen(true);
                  }}
                  className="w-full py-2 text-xs font-semibold text-primary cursor-pointer"
                >
                  Already have an account? Log In
                </button>
              </div>
            </div>
          </div>

          {/* Desktop Logged Out */}
          <div className="hidden sm:block max-w-4xl mx-auto px-6 py-12">
            <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm grid grid-cols-12 gap-8 items-center">
              <div className="col-span-7 space-y-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 px-3 py-1 rounded-full">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Customer & Service Provider Accounts
                </span>
                <h1 className="text-3xl font-extrabold text-slate-900">
                  Manage your jobs, credentials, and direct messages
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Choose Customer to post local job requests and message responding workers, or choose Service Provider to walk through the List Yourself setup and build your credential page.
                </p>
              </div>
              <div className="col-span-5 space-y-3 bg-slate-50 border border-slate-200 rounded-2xl p-5">
                <Button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthIntent("customer");
                    setAuthOpen(true);
                  }}
                  className="w-full h-11 rounded-xl font-bold cursor-pointer"
                >
                  Sign Up as Customer
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthIntent("worker");
                    setAuthOpen(true);
                  }}
                  className="w-full h-11 rounded-xl font-bold cursor-pointer bg-white"
                >
                  Sign Up as Service Provider
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthOpen(true);
                  }}
                  className="w-full h-10 rounded-xl font-semibold text-primary cursor-pointer"
                >
                  Log In to Existing Account
                </Button>
              </div>
            </div>
          </div>
        </div>

        <AuthDialog
          open={authOpen}
          onOpenChange={setAuthOpen}
          initialMode={authMode}
          initialIntent={authIntent}
        />
      </>
    );
  }

  const isProvider = user.accountType === "worker";
  const completion = myWorker ? getCredentialCompletion(myWorker) : null;

  const renderProviderSection = () => (
    <div className="space-y-4">
      {myWorker ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {myWorker.name}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    myWorker.status === "approved"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  {myWorker.status === "approved" ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <Clock className="h-3 w-3" />
                  )}
                  {myWorker.status === "approved" ? "Live Listing" : "Pending Review"}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {myWorker.profession} · {myWorker.location}
              </p>
            </div>

            <Link
              href={`/workers/${myWorker.id}`}
              className="inline-flex items-center gap-1.5 bg-primary text-white text-xs font-bold h-10 px-4 rounded-xl hover:bg-primary/90"
            >
              <Award className="h-4 w-4" />
              Edit Credentials
            </Link>
          </div>

          {completion && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  Credential Profile Progress
                </span>
                <span className="font-bold text-primary">
                  {completion.filled}/{completion.total} completed
                </span>
              </div>
              <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all"
                  style={{
                    width: `${Math.round((completion.filled / completion.total) * 100)}%`,
                  }}
                />
              </div>
              {completion.missing.length > 0 && (
                <p className="text-[11px] text-slate-500">
                  Optional fields you can fill out anytime: {completion.missing.join(", ")}
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-primary/25 rounded-2xl p-5 space-y-3 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">
            Finish Your Service Provider Listing
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            You signed up as a Service Provider. Complete the quick List Yourself steps so customers can view your credentials and reply threads link to your profile.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Button
              type="button"
              onClick={openListYourself}
              className="h-11 px-4 rounded-xl font-bold cursor-pointer gap-2"
            >
              <PlusCircle className="h-4 w-4" />
              Start List Yourself Steps
            </Button>
            <Link
              href="/workers"
              className="inline-flex items-center gap-1.5 h-11 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Search className="h-4 w-4" />
              Find & Claim Existing Listing
            </Link>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            My Job Replies
          </h2>
          <Link
            href="/jobs"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Browse Open Jobs
          </Link>
        </div>

        {loadingActivity ? (
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        ) : myReplies.length === 0 ? (
          <p className="text-xs text-slate-500">
            You haven&apos;t replied to any customer job posts yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {myReplies.map((reply) => (
              <Link
                key={reply.id}
                href={`/jobs/${reply.postId}`}
                className="block border border-slate-200 rounded-xl p-3 hover:bg-slate-50 transition-colors"
              >
                <p className="text-xs text-slate-700 line-clamp-2">{reply.body}</p>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary mt-1.5">
                  View Thread <ArrowRight className="h-3 w-3" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderCustomerSection = () => (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900">My Posted Jobs</h2>
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 bg-primary text-white text-xs font-bold h-9 px-3.5 rounded-xl hover:bg-primary/90"
        >
          <Briefcase className="h-3.5 w-3.5" />
          Go to Job Board
        </Link>
      </div>

      {loadingActivity ? (
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      ) : myPosts.length === 0 ? (
        <p className="text-xs text-slate-500">
          You haven&apos;t posted any job requests yet. Visit the Job Board to post your first job.
        </p>
      ) : (
        <div className="space-y-2.5">
          {myPosts.map((post) => (
            <Link
              key={post.id}
              href={`/jobs/${post.id}`}
              className="block border border-slate-200 rounded-xl p-3.5 hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 truncate">
                  {post.title}
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 capitalize shrink-0">
                  {post.status}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-1 flex items-center justify-between">
                <span>{post.location}</span>
                <span className="font-semibold text-primary">
                  {post.replyCount} {post.replyCount === 1 ? "Reply" : "Replies"}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* ================= MOBILE LAYOUT (sm:hidden) ================= */}
      <div className="sm:hidden px-4 py-5 space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-extrabold text-slate-900 truncate">
                  {user.name}
                </h1>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary/10 text-primary shrink-0">
              {isProvider ? "Provider" : "Customer"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Link
              href="/messages"
              className="inline-flex items-center justify-center gap-1.5 h-11 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-slate-50"
            >
              <MessageSquare className="h-4 w-4 text-primary" />
              Messages
            </Link>
            <Button
              type="button"
              variant="outline"
              onClick={() => logout()}
              className="h-11 rounded-xl text-xs font-bold text-red-600 border-red-200 hover:bg-red-50 cursor-pointer gap-1.5"
            >
              <LogOut className="h-4 w-4" />
              Log Out
            </Button>
          </div>
        </div>

        {isProvider ? renderProviderSection() : renderCustomerSection()}
      </div>

      {/* ================= DESKTOP LAYOUT (hidden sm:block) ================= */}
      <div className="hidden sm:block max-w-6xl mx-auto px-6 lg:px-8 py-8">
        <div className="grid grid-cols-12 gap-6 items-start">
          <aside className="col-span-4 space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-full bg-primary/10 text-primary font-extrabold text-lg flex items-center justify-center">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg font-extrabold text-slate-900 truncate">
                    {user.name}
                  </h1>
                  <p className="text-xs text-slate-500 truncate">{user.email}</p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                <ShieldCheck className="h-3.5 w-3.5" />
                {isProvider ? "Service Provider Account" : "Customer Account"}
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <Link
                  href="/messages"
                  className="flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800"
                >
                  <span className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    Direct Messages
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </Link>
                <Link
                  href="/jobs"
                  className="flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800"
                >
                  <span className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-primary" />
                    Job Board
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </Link>
              </div>
            </div>
          </aside>

          <div className="col-span-8">
            {isProvider ? renderProviderSection() : renderCustomerSection()}
          </div>
        </div>
      </div>
    </div>
  );
}
