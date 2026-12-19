"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MessageSquare,
  Send,
  ArrowLeft,
  ShieldAlert,
  Ban,
  CheckCircle2,
  Loader2,
  ExternalLink,
  Briefcase,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useAuth } from "@/context/auth-context";
import { AuthDialog } from "@/components/shared/auth-dialog";
import {
  getBlockedUserIds,
  getConversationMessages,
  getConversations,
  reportConversation,
  sendDirectMessage,
  toggleUserBlock,
} from "@/lib/messages-api";
import type { DmConversation, DmMessage } from "@/lib/types";

interface MessagesClientProps {
  activeConversationId?: string;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function MessagesClient({ activeConversationId }: MessagesClientProps) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [conversations, setConversations] = useState<DmConversation[]>([]);
  const [messages, setMessages] = useState<DmMessage[]>([]);
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [messageBody, setMessageBody] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);

  // Safety dialog state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [safetyActionError, setSafetyActionError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    if (!user) return;
    setLoadingList(true);
    try {
      const [list, blocks] = await Promise.all([
        getConversations(),
        getBlockedUserIds(),
      ]);
      setConversations(list);
      setBlockedIds(blocks);
    } catch {
      // Non-blocking
    } finally {
      setLoadingList(false);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void loadConversations();
      }
    });
    return () => {
      active = false;
    };
  }, [loadConversations]);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || null;

  const loadThreadMessages = useCallback(async () => {
    if (!user || !activeConversationId) return;
    try {
      const fresh = await getConversationMessages(activeConversationId);
      setMessages(fresh);
    } catch {
      // Non-blocking
    }
  }, [user, activeConversationId]);

  useEffect(() => {
    let active = true;
    if (!user || !activeConversationId) {
      Promise.resolve().then(() => {
        if (active) setMessages([]);
      });
      return () => {
        active = false;
      };
    }

    Promise.resolve().then(async () => {
      if (!active) return;
      setLoadingMessages(true);
      await loadThreadMessages();
      if (active) setLoadingMessages(false);
    });

    const timer = setInterval(() => {
      void loadThreadMessages();
    }, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user, activeConversationId, loadThreadMessages]);

  useEffect(() => {
    if (messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length]);

  const getOtherParty = (conv: DmConversation) => {
    if (!user) return { id: "", name: "" };
    if (conv.customerId === user.id) {
      return { id: conv.providerId, name: conv.providerName };
    }
    return { id: conv.customerId, name: conv.customerName };
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversationId || sending || !messageBody.trim()) return;
    setSendError(null);
    setSending(true);

    try {
      const created = await sendDirectMessage({
        conversationId: activeConversationId,
        body: messageBody.trim(),
      });
      setMessages((prev) => [...prev, created]);
      setMessageBody("");
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversationId
            ? {
                ...c,
                lastMessageAt: created.createdAt,
                lastMessagePreview: created.body.slice(0, 120),
              }
            : c
        )
      );
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : "Could not send message."
      );
    } finally {
      setSending(false);
    }
  };

  const handleToggleBlock = async (targetUserId: string) => {
    setSafetyActionError(null);
    const isBlocked = blockedIds.has(targetUserId);
    try {
      await toggleUserBlock(targetUserId, isBlocked ? "unblock" : "block");
      setBlockedIds((prev) => {
        const next = new Set(prev);
        if (isBlocked) next.delete(targetUserId);
        else next.add(targetUserId);
        return next;
      });
    } catch (err) {
      setSafetyActionError(
        err instanceof Error ? err.message : "Could not update block status."
      );
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversationId || reportSubmitting) return;
    setSafetyActionError(null);
    setReportSubmitting(true);

    try {
      await reportConversation(activeConversationId, reportReason);
      setReportSent(true);
      setReportReason("");
    } catch (err) {
      setSafetyActionError(
        err instanceof Error ? err.message : "Could not submit report."
      );
    } finally {
      setReportSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <div className="min-h-[70vh] bg-slate-50 flex items-center justify-center px-4 py-12">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-md w-full text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Direct Messages
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Log in to message service providers who replied to your jobs or view your customer enquiries.
            </p>
            <Button
              type="button"
              onClick={() => setAuthDialogOpen(true)}
              className="w-full h-11 rounded-xl font-bold cursor-pointer"
            >
              Log In to View Messages
            </Button>
          </div>
        </div>
        <AuthDialog
          open={authDialogOpen}
          onOpenChange={setAuthDialogOpen}
          initialMode="login"
        />
      </>
    );
  }

  const renderConversationList = () => {
    if (loadingList && conversations.length === 0) {
      return (
        <div className="py-12 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      );
    }

    if (conversations.length === 0) {
      return (
        <div className="p-6 text-center space-y-3">
          <MessageSquare className="h-8 w-8 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-800">No messages yet</p>
          <p className="text-xs text-slate-500">
            Start a direct chat from any provider reply on the Job Board or from a claimed worker profile.
          </p>
          <Link
            href="/jobs"
            className="inline-flex items-center justify-center h-10 px-4 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90"
          >
            Browse Job Board
          </Link>
        </div>
      );
    }

    return (
      <div className="divide-y divide-slate-100">
        {conversations.map((conv) => {
          const other = getOtherParty(conv);
          const isActive = conv.id === activeConversationId;
          const isBlocked = blockedIds.has(other.id);

          return (
            <Link
              key={conv.id}
              href={`/messages/${conv.id}`}
              className={`block p-4 transition-colors ${
                isActive ? "bg-primary/5" : "hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 truncate">
                  {other.name}
                </span>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {formatTime(conv.lastMessageAt)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-1">
                <p className="text-xs text-slate-500 truncate">
                  {conv.lastMessagePreview || "No messages yet — say hello"}
                </p>
                {isBlocked && (
                  <span className="text-[10px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded">
                    Blocked
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    );
  };

  const renderThreadView = (isMobile: boolean) => {
    if (!activeConversationId) {
      return (
        <div className="h-full min-h-[420px] flex flex-col items-center justify-center text-center p-8 text-slate-500">
          <MessageSquare className="h-10 w-10 text-slate-300 mb-3" />
          <p className="text-sm font-bold text-slate-800">
            Select a conversation
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Choose a thread from the left to read and send messages.
          </p>
        </div>
      );
    }

    if (!activeConversation && !loadingList) {
      return (
        <div className="p-8 text-center space-y-3">
          <p className="text-sm font-bold text-slate-800">
            Conversation unavailable
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/messages")}
            className="h-10 rounded-xl text-xs"
          >
            Back to Inbox
          </Button>
        </div>
      );
    }

    const other = activeConversation
      ? getOtherParty(activeConversation)
      : { id: "", name: "Chat" };
    const isBlockedByMe = other.id ? blockedIds.has(other.id) : false;

    return (
      <div className="flex flex-col h-full min-h-[480px]">
        {/* Thread Header */}
        <div className="p-4 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {isMobile && (
              <Link
                href="/messages"
                className="p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
                aria-label="Back to messages"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
            )}
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {other.name}
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                {activeConversation?.jobPostId && (
                  <Link
                    href={`/jobs/${activeConversation.jobPostId}`}
                    className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                  >
                    <Briefcase className="h-3 w-3" />
                    Job Thread
                  </Link>
                )}
                {activeConversation?.workerId && (
                  <Link
                    href={`/workers/${activeConversation.workerId}`}
                    className="inline-flex items-center gap-1 text-slate-600 hover:underline"
                  >
                    Profile <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
              </div>
            </div>
          </div>

          {other.id && (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleToggleBlock(other.id)}
                className={`h-8 px-2.5 rounded-lg text-xs font-semibold cursor-pointer gap-1 ${
                  isBlockedByMe
                    ? "text-emerald-700 border-emerald-200"
                    : "text-slate-700"
                }`}
              >
                <Ban className="h-3.5 w-3.5" />
                {isBlockedByMe ? "Unblock" : "Block"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setReportSent(false);
                  setSafetyActionError(null);
                  setReportOpen(true);
                }}
                className="h-8 px-2.5 rounded-lg text-xs font-semibold text-rose-600 border-rose-200 hover:bg-rose-50 cursor-pointer gap-1"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Report
              </Button>
            </div>
          )}
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 max-h-[60vh]">
          {loadingMessages && messages.length === 0 ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              No messages yet. Send a message below to introduce yourself.
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderId === user.id;
              return (
                <div
                  key={msg.id}
                  className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm shadow-2xs ${
                      isMine
                        ? "bg-primary text-white rounded-br-sm"
                        : "bg-white border border-slate-200 text-slate-900 rounded-bl-sm"
                    }`}
                  >
                    <p className="whitespace-pre-line leading-relaxed">
                      {msg.body}
                    </p>
                    <div
                      className={`text-[10px] mt-1 ${
                        isMine ? "text-white/80 text-right" : "text-slate-400"
                      }`}
                    >
                      {formatTime(msg.createdAt)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <div className="p-3 sm:p-4 bg-white border-t border-slate-200 space-y-2">
          {(sendError || safetyActionError) && (
            <p className="text-xs text-red-600 font-medium">
              {sendError || safetyActionError}
            </p>
          )}
          {isBlockedByMe ? (
            <div className="text-xs text-slate-600 bg-slate-100 rounded-xl p-3 text-center">
              You blocked this user. Unblock them above to send messages.
            </div>
          ) : (
            <form onSubmit={handleSend} className="flex items-center gap-2">
              <Input
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                placeholder="Write a message..."
                maxLength={2000}
                disabled={sending}
                className="h-11 rounded-xl flex-1"
              />
              <Button
                type="submit"
                disabled={sending || !messageBody.trim()}
                className="h-11 px-4 rounded-xl font-bold cursor-pointer gap-1.5 shrink-0"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">Send</span>
              </Button>
            </form>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="min-h-screen bg-slate-50">
        {/* ================= MOBILE LAYOUT (sm:hidden) ================= */}
        <div className="sm:hidden">
          {activeConversationId ? (
            <div className="bg-white min-h-[calc(100vh-8rem)] flex flex-col">
              {renderThreadView(true)}
            </div>
          ) : (
            <div className="px-4 py-5 space-y-3">
              <h1 className="text-xl font-extrabold text-slate-900">
                Messages
              </h1>
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                {renderConversationList()}
              </div>
            </div>
          )}
        </div>

        {/* ================= DESKTOP LAYOUT (hidden sm:block) ================= */}
        <div className="hidden sm:block max-w-6xl mx-auto px-6 lg:px-8 py-8">
          <h1 className="text-2xl font-extrabold text-slate-900 mb-5">
            Direct Messages
          </h1>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs grid grid-cols-12 min-h-[540px]">
            <div className="col-span-4 border-r border-slate-200 overflow-y-auto">
              {renderConversationList()}
            </div>
            <div className="col-span-8 flex flex-col">
              {renderThreadView(false)}
            </div>
          </div>
        </div>
      </div>

      {/* Report Conversation Dialog */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold text-slate-900">
              Report Conversation
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Tell us why this conversation is abusive, spam, or suspicious.
            </DialogDescription>
          </DialogHeader>

          {reportSent ? (
            <div className="py-4 text-center space-y-3">
              <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
              <p className="text-sm font-bold text-slate-900">
                Report submitted
              </p>
              <p className="text-xs text-slate-500">
                Thank you. You can also block this user to stop receiving messages immediately.
              </p>
              <Button
                type="button"
                onClick={() => setReportOpen(false)}
                className="w-full h-10 rounded-xl font-bold"
              >
                Close
              </Button>
            </div>
          ) : (
            <form onSubmit={handleReportSubmit} className="space-y-4">
              {safetyActionError && (
                <p className="text-xs text-red-600 font-medium">
                  {safetyActionError}
                </p>
              )}
              <textarea
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe the issue (5 to 500 characters)..."
                required
                minLength={5}
                maxLength={500}
                rows={4}
                className="w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReportOpen(false)}
                  className="h-10 rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={reportSubmitting}
                  className="h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
                >
                  {reportSubmitting ? "Submitting..." : "Submit Report"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
