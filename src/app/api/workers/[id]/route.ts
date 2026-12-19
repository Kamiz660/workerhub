import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getAuthenticatedContext } from "@/lib/server-auth";
import { UpdateWorkerCredentialsSchema } from "@/lib/workers-api";
import type { Worker } from "@/lib/types";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Worker ID is required." }, { status: 400 });
  }

  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdmin();
  } catch {
    return NextResponse.json(
      { error: "Service temporarily unavailable." },
      { status: 503 }
    );
  }

  const auth = await getAuthenticatedContext(request, supabaseAdmin);
  if (!auth) {
    return NextResponse.json(
      { error: "Please log in to update credentials." },
      { status: 401 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = UpdateWorkerCredentialsSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input." },
      { status: 400 }
    );
  }

  const { data: existing, error: fetchError } = await supabaseAdmin
    .from("workers")
    .select("id, user_id, profession, category")
    .eq("id", id)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json({ error: "Worker profile not found." }, { status: 404 });
  }

  if (existing.user_id !== auth.user.id) {
    return NextResponse.json(
      { error: "You can only edit credentials on your own worker profile." },
      { status: 403 }
    );
  }

  const input = parsed.data;
  const updatePayload: Record<string, unknown> = {};

  if (input.profession !== undefined) {
    updatePayload.profession =
      input.profession ||
      existing.category.charAt(0).toUpperCase() + existing.category.slice(1);
  }
  if (input.location !== undefined) updatePayload.location = input.location;
  if (input.experience !== undefined) updatePayload.experience = input.experience;
  if (input.hourlyRate !== undefined) updatePayload.hourlyRate = input.hourlyRate;
  if (input.available !== undefined) updatePayload.available = input.available;
  if (input.bio !== undefined) updatePayload.bio = input.bio;
  if (input.services !== undefined) updatePayload.services = input.services;
  if (input.certifications !== undefined) {
    updatePayload.certifications = input.certifications;
  }
  if (input.workHighlights !== undefined) {
    updatePayload.work_highlights = input.workHighlights;
  }
  if (input.languages !== undefined) updatePayload.languages = input.languages;

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("workers")
    .update(updatePayload)
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .select(
      "id,name,profession,category,rating,reviewCount,location,experience,jobsCompleted,hourlyRate,bio,services,certifications,work_highlights,languages,verified,available,phone,image,status"
    )
    .single();

  if (updateError || !updated) {
    return NextResponse.json(
      { error: "Failed to save credential updates." },
      { status: 500 }
    );
  }

  const worker: Worker = {
    id: updated.id,
    name: updated.name,
    profession: updated.profession,
    category: updated.category,
    rating: Number(updated.rating ?? 0),
    reviewCount: Number(updated.reviewCount ?? 0),
    location: updated.location,
    experience: updated.experience ?? null,
    jobsCompleted: Number(updated.jobsCompleted ?? 0),
    hourlyRate: updated.hourlyRate ?? null,
    bio: updated.bio ?? "",
    services: Array.isArray(updated.services) ? updated.services : [],
    certifications: Array.isArray(updated.certifications) ? updated.certifications : [],
    workHighlights: Array.isArray(updated.work_highlights)
      ? updated.work_highlights
      : [],
    languages: Array.isArray(updated.languages) ? updated.languages : [],
    status: updated.status,
    verified: Boolean(updated.verified),
    available: Boolean(updated.available),
    phone: updated.phone ?? "",
    image: updated.image ?? "",
  };

  return NextResponse.json({ worker }, { status: 200 });
}
