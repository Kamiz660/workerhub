"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Briefcase,
  MapPin,
  MessageSquare,
  Plus,
  Clock,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Filter,
  ArrowRight,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/context/auth-context";
import { AuthDialog, type SignupIntent } from "@/components/shared/auth-dialog";
import { ACTIVE_TOWNS } from "@/lib/constants";
import { VALID_CATEGORIES } from "@/lib/workers-api";
import { createJobPost, getJobPosts } from "@/lib/jobs-api";
import type { JobPost, JobUrgency, WorkerCategory } from "@/lib/types";

interface JobsBoardClientProps {
  initialPosts: JobPost[];
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function JobsBoardClient({ initialPosts }: JobsBoardClientProps) {
  const { user } = useAuth();
  const [posts, setPosts] = useState<JobPost[]>(initialPosts);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedLocation, setSelectedLocation] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"open" | "all">("open");

  // Auth Dialog
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authIntent, setAuthIntent] = useState<SignupIntent>("customer");

  // Create Job Modal/Form
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<WorkerCategory>("electrician");
  const [location, setLocation] = useState("Koothattukulam");
  const [budgetText, setBudgetText] = useState("");
  const [urgency, setUrgency] = useState<JobUrgency>("normal");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    setLoadingPosts(true);
    setFetchError(null);
    try {
      const fresh = await getJobPosts({
        category: selectedCategory,
        location: selectedLocation,
        status: statusFilter,
      });
      setPosts(fresh);
    } catch (err) {
      setFetchError(
        err instanceof Error ? err.message : "Could not load job posts."
      );
    } finally {
      setLoadingPosts(false);
    }
  }, [selectedCategory, selectedLocation, statusFilter]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void loadPosts();
      }
    });
    return () => {
      active = false;
    };
  }, [loadPosts]);

  const handleOpenComposer = () => {
    if (!user) {
      setAuthIntent("customer");
      setAuthDialogOpen(true);
      return;
    }
    if (user.accountType !== "customer") {
      return;
    }
    setComposerOpen(true);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const created = await createJobPost({
        title,
        description,
        category,
        location,
        budgetText,
        urgency,
      });
      setPosts((prev) => [created, ...prev]);
      setTitle("");
      setDescription("");
      setBudgetText("");
      setUrgency("normal");
      setComposerOpen(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not publish job post."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderRoleActionCard = () => {
    if (!user) {
      return (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            Need a local worker or looking for jobs?
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Customers post jobs to get direct replies. Service Providers reply to posts and message customers directly.
          </p>
          <div className="grid grid-cols-1 gap-2 pt-1">
            <Button
              type="button"
              onClick={() => {
                setAuthIntent("customer");
                setAuthDialogOpen(true);
              }}
              className="w-full h-11 rounded-xl font-semibold cursor-pointer"
            >
              Sign Up / Log In as Customer
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAuthIntent("worker");
                setAuthDialogOpen(true);
              }}
              className="w-full h-11 rounded-xl font-semibold cursor-pointer"
            >
              Join as Service Provider
            </Button>
          </div>
        </div>
      );
    }

    if (user.accountType === "customer") {
      return (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-primary uppercase tracking-wider">
            <Briefcase className="h-3.5 w-3.5" />
            Customer Account
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Post a Local Job Request
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Describe the work you need. Verified and local service providers will reply below your post.
          </p>
          <Button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="w-full h-11 rounded-xl font-bold cursor-pointer gap-2"
          >
            <Plus className="h-4 w-4" />
            Post a Job
          </Button>
        </div>
      );
    }

    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 uppercase tracking-wider">
          <UserCheck className="h-3.5 w-3.5" />
          Service Provider
        </div>
        <h2 className="text-base font-bold text-slate-900">
          Reply to Customer Jobs
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Open any job post to send your reply and availability. Customers can message you directly from your reply.
        </p>
        <Link
          href="/account"
          className="inline-flex items-center justify-center w-full h-10 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Manage My Credentials
        </Link>
      </div>
    );
  };

  const renderPostCard = (post: JobPost, isMobile: boolean) => (
    <Link
      key={post.id}
      href={`/jobs/${post.id}`}
      className={`block bg-white border border-slate-200 rounded-2xl hover:border-slate-300 transition-colors shadow-2xs ${
        isMobile ? "p-4" : "p-5"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
          {capitalize(post.category)}
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-slate-600">
          <MapPin className="h-3.5 w-3.5 text-slate-400" />
          {post.location}
        </span>
        {post.urgency === "urgent" && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
            Urgent
          </span>
        )}
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ml-auto ${
            post.status === "open"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {post.status === "open" ? (
            <CheckCircle2 className="h-3 w-3" />
          ) : (
            <Clock className="h-3 w-3" />
          )}
          {post.status === "open" ? "Open" : "Closed"}
        </span>
      </div>

      <h3
        className={`font-bold text-slate-900 leading-snug ${
          isMobile ? "text-base" : "text-lg"
        }`}
      >
        {post.title}
      </h3>
      <p className="text-sm text-slate-600 mt-1.5 line-clamp-3 leading-relaxed">
        {post.description}
      </p>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-medium text-slate-700 truncate">
            Posted by {post.authorName}
          </span>
          <span className="shrink-0">{formatRelativeTime(post.createdAt)}</span>
          {post.budgetText && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
              {post.budgetText}
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1.5 font-semibold text-primary shrink-0">
          <MessageSquare className="h-4 w-4" />
          {post.replyCount} {post.replyCount === 1 ? "Reply" : "Replies"}
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );

  return (
    <>
      <div className="min-h-screen bg-slate-50">
        {/* ================= MOBILE LAYOUT (sm:hidden) ================= */}
        <div className="sm:hidden px-4 py-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                Local Job Board
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Customers post work. Service providers reply.
              </p>
            </div>
            {user?.accountType === "customer" ? (
              <Button
                type="button"
                onClick={handleOpenComposer}
                className="h-11 px-4 rounded-xl font-bold text-xs gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="h-4 w-4" />
                Post Job
              </Button>
            ) : !user ? (
              <Button
                type="button"
                onClick={handleOpenComposer}
                className="h-11 px-3.5 rounded-xl font-bold text-xs cursor-pointer shrink-0"
              >
                Post Job
              </Button>
            ) : null}
          </div>

          {/* Mobile Role Helper Strip */}
          {user?.accountType === "worker" && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900">
              Signed in as <strong>Service Provider</strong>. Tap any job post below to reply and message customers.
            </div>
          )}

          {/* Mobile Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`px-3 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                  selectedCategory === "all"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                All Trades
              </button>
              {VALID_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {capitalize(cat)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Filter by town"
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800"
              >
                <option value="">All Towns</option>
                {ACTIVE_TOWNS.map((town) => (
                  <option key={town.id} value={town.value}>
                    {town.value}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "open" | "all")
                }
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800"
              >
                <option value="open">Open Jobs</option>
                <option value="all">Open & Closed</option>
              </select>
            </div>
          </div>

          {fetchError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{fetchError}</span>
            </div>
          )}

          {loadingPosts && posts.length === 0 ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : posts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
              <Briefcase className="h-8 w-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-800">
                No jobs posted here yet
              </p>
              <p className="text-xs text-slate-500">
                Try switching filters or post the first job request in your town.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => renderPostCard(post, true))}
            </div>
          )}
        </div>

        {/* ================= DESKTOP LAYOUT (hidden sm:block) ================= */}
        <div className="hidden sm:block max-w-6xl mx-auto px-6 lg:px-8 py-8">
          <div className="flex items-end justify-between mb-6">
            <div>
              <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                Local Job Board
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Customers post repair or project requests. Local service providers reply directly in the thread.
              </p>
            </div>
            {user?.accountType === "customer" && (
              <Button
                type="button"
                onClick={handleOpenComposer}
                className="h-11 px-5 rounded-xl font-bold cursor-pointer gap-2"
              >
                <Plus className="h-4 w-4" />
                Post a Job
              </Button>
            )}
          </div>

          <div className="grid grid-cols-12 gap-6 items-start">
            {/* Left Feed Column */}
            <div className="col-span-8 space-y-4">
              {/* Desktop Filter Bar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <Filter className="h-4 w-4 text-slate-400 mr-1" />
                  <select
                    aria-label="Filter trade"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800"
                  >
                    <option value="all">All Trades</option>
                    {VALID_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {capitalize(cat)}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter town"
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800"
                  >
                    <option value="">All Towns</option>
                    {ACTIVE_TOWNS.map((town) => (
                      <option key={town.id} value={town.value}>
                        {town.value}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setStatusFilter("open")}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      statusFilter === "open"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600"
                    }`}
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter("all")}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      statusFilter === "all"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600"
                    }`}
                  >
                    All Posts
                  </button>
                </div>
              </div>

              {fetchError && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{fetchError}</span>
                </div>
              )}

              {loadingPosts && posts.length === 0 ? (
                <div className="py-16 flex justify-center">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" />
                </div>
              ) : posts.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-2">
                  <Briefcase className="h-10 w-10 text-slate-300 mx-auto" />
                  <h2 className="text-base font-bold text-slate-900">
                    No matching job posts yet
                  </h2>
                  <p className="text-sm text-slate-500">
                    Adjust your trade or town filter, or create the first request.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {posts.map((post) => renderPostCard(post, false))}
                </div>
              )}
            </div>

            {/* Right Sidebar */}
            <aside className="col-span-4 space-y-4 sticky top-22">
              {renderRoleActionCard()}

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  How the Job Board Works
                </h3>
                <ol className="text-xs text-slate-600 space-y-2 list-decimal list-inside leading-relaxed">
                  <li>Customers post a job with town, trade, and details.</li>
                  <li>Service Providers reply publicly with availability or an estimate.</li>
                  <li>Customers reply in-thread or click Message to DM directly.</li>
                </ol>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* Create Job Dialog (Shared Form Logic) */}
      <Dialog open={composerOpen} onOpenChange={setComposerOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl p-6 max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-extrabold text-slate-900">
              Post a Job Request
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreatePost} className="space-y-4 mt-2">
            {submitError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-xl font-medium">
                {submitError}
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Job Title
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Need electrician to fix main breaker tripping"
                required
                minLength={5}
                maxLength={140}
                className="h-11 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Trade Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as WorkerCategory)}
                  className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  {VALID_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {capitalize(cat)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Town / Locality
                </label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Koothattukulam"
                  required
                  minLength={2}
                  maxLength={100}
                  className="h-11 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Budget (Optional)
                </label>
                <Input
                  value={budgetText}
                  onChange={(e) => setBudgetText(e.target.value)}
                  placeholder="e.g. ₹500 - ₹1,500"
                  maxLength={80}
                  className="h-11 rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Timeline
                </label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as JobUrgency)}
                  className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="normal">Standard (This week)</option>
                  <option value="urgent">Urgent (Today / Tomorrow)</option>
                  <option value="flexible">Flexible</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Job Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what needs to be done, exact area/landmark, and preferred timing..."
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setComposerOpen(false)}
                className="h-11 rounded-xl cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="h-11 px-5 rounded-xl font-bold cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Publishing...
                  </>
                ) : (
                  "Publish Job"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AuthDialog
        open={authDialogOpen}
        onOpenChange={setAuthDialogOpen}
        initialMode="signup"
        initialIntent={authIntent}
        contextReason="post_job"
      />
    </>
  );
}
