import type { FeedPost } from './feed'

/** Posts already loaded, by list, so going back to the feed shows them straight away. */
export const feedCache = new Map<string, { posts: FeedPost[]; more: boolean; at: number }>()

/** Forget cached posts (after you share, comment, follow or delete something) so lists reload. */
export function clearFeedCache() {
  feedCache.clear()
}
