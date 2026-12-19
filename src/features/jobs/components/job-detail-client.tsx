"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  MessageSquare,
  Send,
  Loader2,
  CheckCircle2,
  Lock,
  BadgeCheck,
  ExternalLink,
  CornerDownRight,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { AuthDialog, type SignupIntent } from "@/components/shared/auth-dialog";
import { createJobReply, updateJobPostStatus } from "@/lib/jobs-api";
import { startOrOpenConversation } from "@/lib/messages-api";
import type { JobPost, JobReply } from "@/lib/types";

interface JobDetailClientProps {
  initialPost: JobPost;
  initialReplies: JobReply[];
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function JobDetailClient({
  initialPost,
  initialReplies,
}: JobDetailClientProps) {
  const { user } = useAuth();
  const router = useRouter();

  const [post, setPost] = useState<JobPost>(initialPost);
  const [replies, setReplies] = useState<JobReply[]>(initialReplies);

  // Top-level provider reply state
  const [replyBody, setReplyBody] = useState("");
  const [estimateText, setEstimateText] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  // Nested reply state
  const [activeParentId, setActiveParentId] = useState<string | null>(null);
  const [childBody, setChildBody] = useState("");
  const [submittingChild, setSubmittingChild] = useState(false);

  // DM & Status state
  const [startingDmForReplyId, setStartingDmForReplyId] = useState<string | null>(
    null
  );
  const [dmError, setDmError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Auth modal
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authIntent, setAuthIntent] = useState<SignupIntent>("worker");

  const isPostOwner = Boolean(user && user.id === post.authorId);
  const isProvider = user?.accountType === "worker";

  const topLevelReplies = useMemo(
    () => replies.filter((r) => !r.parentReplyId),
    [replies]
  );

  const childrenByParent = useMemo(() => {
    const map = new Map<string, JobReply[]>();
    for (const r of replies) {
      if (!r.parentReplyId) continue;
      const list = map.get(r.parentReplyId) ?? [];
      list.push(r);
      map.set(r.parentReplyId, list);
    }
    return map;
  }, [replies]);

  const handleTopLevelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingReply) return;
    setReplyError(null);
    setSubmittingReply(true);

    try {
      const created = await createJobReply({
        postId: post.id,
        parentReplyId: null,
        body: replyBody,
        estimateText,
      });
      setReplies((prev) => [...prev, created]);
      setPost((prev) => ({ ...prev, replyCount: prev.replyCount + 1 }));
      setReplyBody("");
      setEstimateText("");
    } catch (err) {
      setReplyError(
        err instanceof Error ? err.message : "Could not publish reply."
      );
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleChildSubmit = async (e: React.FormEvent, parentId: string) => {
    e.preventDefault();
    if (submittingChild) return;
    setReplyError(null);
    setSubmittingChild(true);

    try {
      const created = await createJobReply({
        postId: post.id,
        parentReplyId: parentId,
        body: childBody,
        estimateText: "",
      });
      setReplies((prev) => [...prev, created]);
      setPost((prev) => ({ ...prev, replyCount: prev.replyCount + 1 }));
      setChildBody("");
      setActiveParentId(null);
    } catch (err) {
      setReplyError(
        err instanceof Error ? err.message : "Could not send thread reply."
      );
    } finally {
      setSubmittingChild(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!isPostOwner || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      const nextStatus = post.status === "open" ? "closed" : "open";
      const updated = await updateJobPostStatus(post.id, nextStatus);
      setPost(updated);
    } catch {
      // Ignore transient error
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleStartDm = async (reply: JobReply) => {
    setDmError(null);
    if (!user) {
      setAuthIntent("customer");
      setAuthDialogOpen(true);
      return;
    }
    if (user.id === reply.authorId) return;

    setStartingDmForReplyId(reply.id);
    try {
      const conv = await startOrOpenConversation({
        recipientUserId: reply.authorId,
        jobPostId: post.id,
        workerId: reply.workerId,
      });
      router.push(`/messages/${conv.id}`);
    } catch (err) {
      setDmError(
        err instanceof Error ? err.message : "Could not open direct message."
      );
    } finally {
      setStartingDmForReplyId(null);
    }
  };

  const renderReplyComposer = () => {
    if (post.status !== "open") {
      return (
        <div className="bg-slate-100 border border-slate-200 rounded-2xl p-4 text-xs font-medium text-slate-600 flex items-center gap-2">
          <Lock className="h-4 w-4 text-slate-500 shrink-0" />
          This job post is closed to new replies.
        </div>
      );
    }

    if (!user) {
      return (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-slate-900">
              Are you a Service Provider?
            </p>
            <p className="text-xs text-slate-500">
              Log in or sign up as a Service Provider to reply to this job.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => {
              setAuthIntent("worker");
              setAuthDialogOpen(true);
            }}
            className="h-11 rounded-xl font-bold cursor-pointer shrink-0"
          >
            Reply as Service Provider
          </Button>
        </div>
      );
    }

    if (!isProvider) {
      return (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-600">
          {isPostOwner
            ? "Service providers will reply below. You can reply inside their thread or click Message to DM them directly."
            : "Top-level replies are restricted to Service Provider accounts."}
        </div>
      );
    }

    return (
      <form
        onSubmit={handleTopLevelSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            Reply as Service Provider
          </span>
        </div>

        <textarea
          value={replyBody}
          onChange={(e) => setReplyBody(e.target.value)}
          placeholder="Introduce your experience, availability, and how you can help with this job..."
          required
          minLength={2}
          maxLength={1500}
          rows={3}
          className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
        />

        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
          <Input
            value={estimateText}
            onChange={(e) => setEstimateText(e.target.value)}
            placeholder="Optional estimate / timing (e.g. Available today, ₹600 visit)"
            maxLength={80}
            className="h-11 rounded-xl sm:max-w-xs"
          />
          <Button
            type="submit"
            disabled={submittingReply}
            className="h-11 px-5 rounded-xl font-bold cursor-pointer gap-2"
          >
            {submittingReply ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Post Reply
          </Button>
        </div>
      </form>
    );
  };

  const renderReplyThread = (reply: JobReply) => {
    const children = childrenByParent.get(reply.id) ?? [];
    const canReplyInThread =
      post.status === "open" && Boolean(user && (isPostOwner || isProvider));
    const canMessage = Boolean(
      reply.authorRole === "worker" && (!user || user.id !== reply.authorId)
    );

    return (
      <div
        key={reply.id}
        className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center">
              {reply.authorName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-bold text-slate-900">
                  {reply.authorName}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <BadgeCheck className="h-3 w-3" />
                  Service Provider
                </span>
              </div>
              <span className="text-[11px] text-slate-400">
                {formatDateTime(reply.createdAt)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {reply.estimateText && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                {reply.estimateText}
              </span>
            )}
            {reply.workerId && (
              <Link
                href={`/workers/${reply.workerId}`}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Credentials
                <ExternalLink className="h-3 w-3" />
              </Link>
            )}
            {canMessage && (
              <Button
                type="button"
                size="sm"
                onClick={() => handleStartDm(reply)}
                disabled={startingDmForReplyId === reply.id}
                className="h-9 px-3 rounded-xl text-xs font-bold cursor-pointer gap-1.5"
              >
                {startingDmForReplyId === reply.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <MessageSquare className="h-3.5 w-3.5" />
                )}
                Message
              </Button>
            )}
          </div>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
          {reply.body}
        </p>

        {canReplyInThread && (
          <div>
            <button
              type="button"
              onClick={() =>
                setActiveParentId((prev) =>
                  prev === reply.id ? null : reply.id
                )
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary cursor-pointer"
            >
              <CornerDownRight className="h-3.5 w-3.5" />
              Reply in thread
            </button>
          </div>
        )}

        {activeParentId === reply.id && (
          <form
            onSubmit={(e) => handleChildSubmit(e, reply.id)}
            className="pl-4 border-l-2 border-primary/30 space-y-2 pt-1"
          >
            <textarea
              value={childBody}
              onChange={(e) => setChildBody(e.target.value)}
              placeholder="Write a reply in this thread..."
              required
              minLength={2}
              maxLength={1500}
              rows={2}
              className="w-full rounded-xl border border-slate-200 p-2.5 text-sm"
            />
            <div className="flex gap-2">
              <Button
                type="submit"
                size="sm"
                disabled={submittingChild}
                className="h-9 px-4 rounded-xl text-xs font-bold cursor-pointer"
              >
                {submittingChild ? "Sending..." : "Send"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setActiveParentId(null)}
                className="h-9 px-3 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </Button>
            </div>
          </form>
        )}

        {children.length > 0 && (
          <div className="pl-4 border-l-2 border-slate-200 space-y-2.5 pt-1">
            {children.map((child) => (
              <div
                key={child.id}
                className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-900">
                      {child.authorName}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-slate-200 text-slate-600">
                      {child.authorRole === "customer"
                        ? "Job Poster"
                        : "Service Provider"}
                    </span>
                  </div>
                  <span className="text-slate-400">
                    {formatDateTime(child.createdAt)}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {child.body}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderPostHeaderCard = () => (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
          {post.category.charAt(0).toUpperCase() + post.category.slice(1)}
        </span>
        <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
          <MapPin className="h-3.5 w-3.5 text-slate-400" />
          {post.location}
        </span>
        {post.budgetText && (
          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
            {post.budgetText}
          </span>
        )}
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold ml-auto ${
            post.status === "open"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          <CheckCircle2 className="h-3 w-3" />
          {post.status === "open" ? "Open" : "Closed"}
        </span>
      </div>

      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
        {post.title}
      </h1>

      <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
        {post.description}
      </p>

      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div>
          Posted by <strong className="text-slate-800">{post.authorName}</strong>{" "}
          on {formatDateTime(post.createdAt)}
        </div>
        {isPostOwner && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleToggleStatus}
            disabled={updatingStatus}
            className="h-9 rounded-xl text-xs font-semibold cursor-pointer"
          >
            {post.status === "open" ? "Mark as Closed" : "Reopen Job"}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className="min-h-screen bg-slate-50">
        {/* ================= MOBILE LAYOUT (sm:hidden) ================= */}
        <div className="sm:hidden px-4 py-5 space-y-4">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Job Board
          </Link>

          {renderPostHeaderCard()}
          {renderReplyComposer()}

          {(replyError || dmError) && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{replyError || dmError}</span>
            </div>
          )}

          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              Provider Replies ({topLevelReplies.length})
            </h2>
            {topLevelReplies.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
                No provider replies yet.
              </div>
            ) : (
              topLevelReplies.map(renderReplyThread)
            )}
          </div>
        </div>

        {/* ================= DESKTOP LAYOUT (hidden sm:block) ================= */}
        <div className="hidden sm:block max-w-6xl mx-auto px-6 lg:px-8 py-8">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 mb-5"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Job Board
          </Link>

          <div className="grid grid-cols-12 gap-6 items-start">
            <div className="col-span-8 space-y-5">
              {renderPostHeaderCard()}
              {renderReplyComposer()}

              {(replyError || dmError) && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-sm text-red-700 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{replyError || dmError}</span>
                </div>
              )}

              <div className="space-y-3.5">
                <h2 className="text-base font-bold text-slate-900">
                  Service Provider Replies ({topLevelReplies.length})
                </h2>
                {topLevelReplies.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                    No provider replies yet. Service providers can respond above.
                  </div>
                ) : (
                  topLevelReplies.map(renderReplyThread)
                )}
              </div>
            </div>

            <aside className="col-span-4 space-y-4 sticky top-22">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Job Summary
                </h3>
                <dl className="text-xs space-y-2">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Status</dt>
                    <dd className="font-semibold text-slate-900 capitalize">
                      {post.status}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Location</dt>
                    <dd className="font-semibold text-slate-900">
                      {post.location}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Total Replies</dt>
                    <dd className="font-semibold text-slate-900">
                      {post.replyCount}
                    </dd>
                  </div>
                  {post.budgetText && (
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Budget</dt>
                      <dd className="font-semibold text-slate-900">
                        {post.budgetText}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </aside>
          </div>
        </div>
      </div>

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
