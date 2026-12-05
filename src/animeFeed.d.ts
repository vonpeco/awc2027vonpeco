import type { FeedPost } from "./AnimeFeed";
export function isFeedPost(value: unknown): value is FeedPost;
export function publicFeed(posts: FeedPost[]): Omit<FeedPost,"visibility">[];
