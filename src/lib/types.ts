export type AccountType = "customer" | "worker";

export type WorkerCategory =
  | "electrician"
  | "plumber"
  | "carpenter"
  | "painter"
  | "technician"
  | "cleaner"
  | "mason"
  | "welder";

export interface Worker {
  id: string;
  name: string;
  profession: string;
  category: WorkerCategory;
  rating: number;
  reviewCount: number;
  location: string;
  experience: number | null;
  jobsCompleted: number;
  hourlyRate: number | null;
  bio: string;
  services: string[];
  languages?: string[];
  certifications?: string[];
  workHighlights?: string[];
  status?: "pending" | "approved" | "rejected";
  verified: boolean;
  available: boolean;
  phone: string;
  email?: string;
  image: string;
}

export interface WorkerOwnerStatus {
  isClaimed: boolean;
  isOwner: boolean;
  ownerId: string | null;
}

export type JobUrgency = "normal" | "urgent" | "flexible";
export type JobStatus = "open" | "closed";

export interface JobPost {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  description: string;
  category: WorkerCategory;
  location: string;
  budgetText: string;
  urgency: JobUrgency;
  status: JobStatus;
  replyCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface JobReply {
  id: string;
  postId: string;
  parentReplyId: string | null;
  authorId: string;
  authorRole: AccountType;
  workerId: string | null;
  authorName: string;
  body: string;
  estimateText: string;
  createdAt: string;
}

export interface DmConversation {
  id: string;
  jobPostId: string | null;
  customerId: string;
  providerId: string;
  workerId: string | null;
  customerName: string;
  providerName: string;
  lastMessageAt: string;
  lastMessagePreview: string;
  createdAt: string;
}

export interface DmMessage {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
}

export interface CategoryInfo {
  id: WorkerCategory;
  label: string;
  icon: string;
  description: string;
  workerCount: number;
}

export interface Review {
  id: string;
  workerId: string;
  author: string;
  rating: number;
  comment: string;
  date: string;
}
