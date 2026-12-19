import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock Supabase before importing the module under test
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      signUp: vi.fn(),
      signOut: vi.fn(),
    },
    from: vi.fn(() => ({
      insert: vi.fn(),
    })),
  },
}));

import { signUp } from "@/features/auth/auth-service";
import { supabase } from "@/lib/supabase";

describe("signUp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid email format", async () => {
    const result = await signUp({
      name: "Test",
      email: "not-an-email",
      password: "12345678",
    });

    expect(result).toEqual({
      success: false,
      error: "Please enter a valid email address.",
    });
  });

  it("rejects password shorter than 8 characters", async () => {
    const result = await signUp({
      name: "Test",
      email: "test@example.com",
      password: "short",
    });

    expect(result).toEqual({
      success: false,
      error: "Password must be at least 8 characters.",
    });
  });

  it("successful signup creates auth user, inserts profile with role 'user', returns user", async () => {
    const mockInsert = vi.fn().mockResolvedValue({ error: null });
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: {
        user: { id: "uuid-1", email: "alice@example.com" },
        session: {},
      },
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.signUp>>);
    vi.mocked(supabase.from).mockReturnValue({
      insert: mockInsert,
    } as unknown as ReturnType<typeof supabase.from>);

    const result = await signUp({
      name: "Alice",
      email: "alice@example.com",
      password: "securepass",
    });

    // Assert Supabase auth was called correctly
    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: "alice@example.com",
      password: "securepass",
      options: {
        data: {
          name: "Alice",
          account_type: "customer",
        },
      },
    });

    // Assert profile was inserted with role "user" and account_type "customer"
    expect(supabase.from).toHaveBeenCalledWith("profiles");
    expect(mockInsert).toHaveBeenCalledWith({
      id: "uuid-1",
      name: "Alice",
      role: "user",
      account_type: "customer",
    });

    // Assert return value
    expect(result).toEqual({
      success: true,
      user: {
        id: "uuid-1",
        email: "alice@example.com",
        name: "Alice",
        role: "user",
        accountType: "customer",
      },
    });
  });

  it("duplicate email returns friendly error", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "User already registered" },
    } as unknown as Awaited<ReturnType<typeof supabase.auth.signUp>>);

    const result = await signUp({
      name: "Bob",
      email: "taken@example.com",
      password: "securepass",
    });

    expect(result).toEqual({
      success: false,
      error: "An account with this email already exists.",
    });
  });

  it("profile insert failure signs out user and returns recoverable error", async () => {
    const mockInsert = vi.fn().mockResolvedValue({ error: { message: "insert failed" } });
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: {
        user: { id: "uuid-2", email: "charlie@example.com" },
        session: {},
      },
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.signUp>>);
    vi.mocked(supabase.from).mockReturnValue({
      insert: mockInsert,
    } as unknown as ReturnType<typeof supabase.from>);
    vi.mocked(supabase.auth.signOut).mockResolvedValue({
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.signOut>>);

    const result = await signUp({
      name: "Charlie",
      email: "charlie@example.com",
      password: "securepass",
    });

    // Assert signOut was called to clean up session
    expect(supabase.auth.signOut).toHaveBeenCalled();

    // Assert recoverable error message
    expect(result).toEqual({
      success: false,
      error: "Account created but profile setup failed. Please try logging in — your profile will be completed automatically.",
    });
  });

  it("unexpected Supabase auth error returns friendly message", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "internal server error" },
    } as unknown as Awaited<ReturnType<typeof supabase.auth.signUp>>);

    const result = await signUp({
      name: "Dana",
      email: "dana@example.com",
      password: "securepass",
    });

    expect(result).toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });

    // Assert no profile insert was attempted
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("returns requiresConfirmation without profile insert or signOut when session is null", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: {
        user: { id: "uuid-3", email: "pending@example.com" },
        session: null,
      },
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.signUp>>);

    const result = await signUp({
      name: "Pending User",
      email: "pending@example.com",
      password: "securepass",
    });

    expect(result).toEqual({
      success: true,
      requiresConfirmation: true,
      message:
        "Account created. Please check your email to confirm your account before logging in.",
    });
    expect(supabase.from).not.toHaveBeenCalled();
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
  });

  it("treats 23505 profile conflict as success when DB trigger already created profile", async () => {
    const mockInsert = vi.fn().mockResolvedValue({
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    });
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: {
        user: { id: "uuid-4", email: "trigger@example.com" },
        session: {},
      },
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.signUp>>);
    vi.mocked(supabase.from).mockReturnValue({
      insert: mockInsert,
    } as unknown as ReturnType<typeof supabase.from>);

    const result = await signUp({
      name: "Trigger User",
      email: "trigger@example.com",
      password: "securepass",
    });

    expect(supabase.auth.signOut).not.toHaveBeenCalled();
    expect(result).toEqual({
      success: true,
      user: {
        id: "uuid-4",
        email: "trigger@example.com",
        name: "Trigger User",
        role: "user",
        accountType: "customer",
      },
    });
  });

  it("persists worker accountType when signing up as service provider", async () => {
    const mockInsert = vi.fn().mockResolvedValue({ error: null });
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: {
        user: { id: "uuid-5", email: "worker@example.com" },
        session: {},
      },
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.signUp>>);
    vi.mocked(supabase.from).mockReturnValue({
      insert: mockInsert,
    } as unknown as ReturnType<typeof supabase.from>);

    const result = await signUp({
      name: "Worker Pro",
      email: "worker@example.com",
      password: "securepass",
      accountType: "worker",
    });

    expect(mockInsert).toHaveBeenCalledWith({
      id: "uuid-5",
      name: "Worker Pro",
      role: "user",
      account_type: "worker",
    });
    expect(result).toEqual({
      success: true,
      user: {
        id: "uuid-5",
        email: "worker@example.com",
        name: "Worker Pro",
        role: "user",
        accountType: "worker",
      },
    });
  });
});
