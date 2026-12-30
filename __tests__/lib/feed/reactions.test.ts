import { press } from "@/components/social/PostCard";

jest.mock("@/utils/api/fetch", () => ({ customFetch: jest.fn() }));

describe("pressing a reaction", () => {
  const post = { reactions: { like: 2, love: 1 }, my_reaction: null, comment_count: 0 };

  it("adds one, takes it back, and replaces it by another", () => {
    const liked = press(post, "like");
    expect(liked).toEqual({ reactions: { like: 3, love: 1 }, my_reaction: "like" });
    expect(press({ ...post, ...liked }, "like")).toEqual({ reactions: { like: 2, love: 1 }, my_reaction: null });
    expect(press({ ...post, ...liked }, "love")).toEqual({ reactions: { like: 2, love: 2 }, my_reaction: "love" });
  });
});
