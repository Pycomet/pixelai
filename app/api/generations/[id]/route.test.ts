import { beforeEach, describe, expect, it, vi } from "vitest";

interface MockDocSnapshot {
  exists: boolean;
  get: (key: string) => string | undefined;
}

let mockGetFn: ReturnType<typeof vi.fn>;
let mockDeleteFn: ReturnType<typeof vi.fn>;

vi.mock("@/lib/auth/verify-request", () => ({ verifyRequest: vi.fn() }));
vi.mock("@/lib/storage/blob", () => ({ deleteGeneratedImage: vi.fn() }));
vi.mock("@/lib/firebase/admin", () => ({
  adminDb: vi.fn(() => ({
    collection: () => ({
      doc: () => ({
        get: mockGetFn,
        delete: mockDeleteFn,
      }),
    }),
  })),
}));

import { verifyRequest } from "@/lib/auth/verify-request";
import { deleteGeneratedImage } from "@/lib/storage/blob";
import { DELETE } from "./route";

const makeReq = () => new Request("http://test/api/generations/gen123", { method: "DELETE" });

describe("DELETE /api/generations/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyRequest).mockResolvedValue({ uid: "u1" });
    vi.mocked(deleteGeneratedImage).mockResolvedValue(undefined);

    mockGetFn = vi.fn(async (): Promise<MockDocSnapshot> => ({
      exists: true,
      get: (key: string) => {
        const data: Record<string, string | undefined> = { uid: "u1", blobUrl: "https://blob.test/img.png" };
        return data[key];
      },
    }));
    mockDeleteFn = vi.fn(async () => undefined);
  });

  it("returns 401 without valid auth", async () => {
    vi.mocked(verifyRequest).mockResolvedValue(null);
    const res = await DELETE(makeReq(), { params: Promise.resolve({ id: "gen123" }) });
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("unauthenticated");
  });

  it("returns 404 when doc does not exist", async () => {
    mockGetFn = vi.fn(async (): Promise<MockDocSnapshot> => ({ exists: false, get: () => undefined }));
    const res = await DELETE(makeReq(), { params: Promise.resolve({ id: "gen123" }) });
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("invalid_input");
  });

  it("returns 404 when uid does not match (no existence leak)", async () => {
    mockGetFn = vi.fn(async (): Promise<MockDocSnapshot> => ({
      exists: true,
      get: (key: string) => {
        const data: Record<string, string | undefined> = { uid: "u2", blobUrl: "https://blob.test/img.png" };
        return data[key];
      },
    }));
    const res = await DELETE(makeReq(), { params: Promise.resolve({ id: "gen123" }) });
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("invalid_input");
    // Verify delete was not called
    expect(mockDeleteFn).not.toHaveBeenCalled();
    expect(vi.mocked(deleteGeneratedImage)).not.toHaveBeenCalled();
  });

  it("returns identical 404 response for missing doc and uid mismatch", async () => {
    // Get 404 response when doc does not exist
    mockGetFn = vi.fn(async (): Promise<MockDocSnapshot> => ({ exists: false, get: () => undefined }));
    const resMissing = await DELETE(makeReq(), { params: Promise.resolve({ id: "gen123" }) });
    const bodyMissing = await resMissing.json();

    // Reset and get 404 response when uid does not match
    vi.clearAllMocks();
    vi.mocked(verifyRequest).mockResolvedValue({ uid: "u1" });
    mockGetFn = vi.fn(async (): Promise<MockDocSnapshot> => ({
      exists: true,
      get: (key: string) => {
        const data: Record<string, string | undefined> = { uid: "u2", blobUrl: "https://blob.test/img.png" };
        return data[key];
      },
    }));
    const resMismatch = await DELETE(makeReq(), { params: Promise.resolve({ id: "gen123" }) });
    const bodyMismatch = await resMismatch.json();

    // Assert responses are deeply equal (anti-leak property)
    expect(bodyMissing).toEqual(bodyMismatch);
  });

  it("deletes blob then doc and returns 200 on happy path", async () => {
    const res = await DELETE(makeReq(), { params: Promise.resolve({ id: "gen123" }) });
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);

    // Verify blob delete was called before doc delete
    expect(vi.mocked(deleteGeneratedImage)).toHaveBeenCalledWith("https://blob.test/img.png");
    expect(mockDeleteFn).toHaveBeenCalled();

    const blobCallOrder = vi.mocked(deleteGeneratedImage).mock.invocationCallOrder[0];
    const docCallOrder = mockDeleteFn.mock.invocationCallOrder[0];
    expect(blobCallOrder < docCallOrder).toBe(true);
  });

  it("skips blob delete when blobUrl is absent but still deletes doc", async () => {
    mockGetFn = vi.fn(async (): Promise<MockDocSnapshot> => ({
      exists: true,
      get: (key: string) => {
        const data: Record<string, string | undefined> = { uid: "u1" };
        return data[key];
      },
    }));
    const res = await DELETE(makeReq(), { params: Promise.resolve({ id: "gen123" }) });
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
    expect(vi.mocked(deleteGeneratedImage)).not.toHaveBeenCalled();
    expect(mockDeleteFn).toHaveBeenCalled();
  });

  it("returns 502 with provider_error when deleteGeneratedImage rejects", async () => {
    vi.mocked(deleteGeneratedImage).mockRejectedValueOnce(new Error("Blob deletion failed"));
    const res = await DELETE(makeReq(), { params: Promise.resolve({ id: "gen123" }) });
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.error.code).toBe("provider_error");
    expect(body.error.message).toBe("Delete failed. Please try again.");
    expect(body.error.message).not.toContain("Blob deletion failed");
    // Verify doc.delete was NOT called due to error
    expect(mockDeleteFn).not.toHaveBeenCalled();
  });
});
