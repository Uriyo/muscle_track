// The Feed, talking to Supabase. Everything here is online-only and needs sign-in; the rules about who sees
// what live in the database (supabase/migrations/20261210180000_feed.sql), not here.

import type { PostgrestError } from '@supabase/supabase-js'
import { cleanStats, type PostStats } from './postStats'
import type { StreakFields } from './streak'
import { supabase } from './supabase'

export interface Profile extends StreakFields {
  user_id: string
  handle: string
  display_name: string
  bio: string
  avatar_url: string | null
  /** Whether you show your streak on the Feed: null until you've been asked. */
  show_streak: boolean | null
}

/** Someone's name and picture, and their streak if they show it. */
export interface Author extends Partial<StreakFields> {
  user_id: string
  handle: string
  display_name: string
  avatar_url: string | null
}

export type PostKind = 'workout' | 'photo'

export interface FeedPost extends Author {
  id: string
  /** A shared workout, or a photo with a caption. */
  kind: PostKind
  source_id: string | null
  title: string
  caption: string
  stats: PostStats
  photo_path: string | null
  /** A short-lived link to the photo. */
  photoUrl?: string
  createdAt: number
  props: number
  comments: number
  propped: boolean
}

export interface FeedComment {
  id: string
  post_id: string
  body: string
  createdAt: number
  author: Author
}

export interface ProfileCard extends Omit<Profile, 'show_streak'> {
  posts: number
  followers: number
  following: number
  i_follow: boolean
  follows_me: boolean
  i_blocked: boolean
}

export interface PersonRow extends Author {
  i_follow: boolean
}

export type ReportReason = 'spam' | 'abuse' | 'nudity' | 'other'
export const REPORT_REASONS: { id: ReportReason; label: string }[] = [
  { id: 'spam', label: 'Spam or ads' },
  { id: 'abuse', label: 'Harassment or hate' },
  { id: 'nudity', label: 'Nudity or sexual content' },
  { id: 'other', label: 'Something else' },
]

export const BUCKET = 'post-photos'

export class FeedError extends Error {}

/** A message people can act on, from a Supabase error or a failed request. */
export function feedMessage(e: unknown): string {
  if (e instanceof FeedError) return e.message
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'You’re offline. Try again when you’re connected.'
  const pe = e as Partial<PostgrestError> & { message?: string }
  if (pe?.code === '23505') return 'That’s already taken.'
  if (pe?.code === 'P0001' && pe.message) return pe.message
  if (pe?.code === '42501') return 'You can’t do that here.'
  if (pe?.message && /fetch|network/i.test(pe.message)) return 'Couldn’t reach the server. Check your connection and try again.'
  return 'Something went wrong. Try again.'
}

function sb() {
  if (!supabase) throw new FeedError('The feed needs an account. This copy of the app runs on this phone only.')
  return supabase
}

async function myId(): Promise<string> {
  const { data } = await sb().auth.getSession()
  const id = data.session?.user.id
  if (!id) throw new FeedError('Sign in to use the feed.')
  return id
}

function check<T>(res: { data: T; error: PostgrestError | null }): T {
  if (res.error) throw res.error
  return res.data
}

// ---------- Profiles ----------

const PROFILE_COLUMNS = 'user_id, handle, display_name, bio, avatar_url, show_streak, streak_weeks, streak_week'

export async function getMyProfile(): Promise<Profile | null> {
  const id = await myId()
  return check(await sb().from('profiles').select(PROFILE_COLUMNS).eq('user_id', id).maybeSingle())
}

export async function saveProfile(p: Pick<Profile, 'handle' | 'display_name' | 'bio' | 'avatar_url'>): Promise<Profile> {
  const id = await myId()
  const res = await sb()
    .from('profiles')
    .upsert({ user_id: id, handle: p.handle, display_name: p.display_name.trim(), bio: p.bio.trim(), avatar_url: p.avatar_url }, { onConflict: 'user_id' })
    .select(PROFILE_COLUMNS)
    .single()
  if (res.error?.code === '23505') throw new FeedError('That handle is taken. Try another.')
  return check(res) as Profile
}

export async function handleTaken(handle: string): Promise<boolean> {
  const id = await myId()
  const rows = check(await sb().from('profiles').select('user_id').eq('handle', handle).limit(1)) ?? []
  return rows.length > 0 && rows[0].user_id !== id
}

export async function profileCard(handle: string): Promise<ProfileCard | null> {
  const rows = check(await sb().rpc('profile_card', { h: handle })) as ProfileCard[]
  return rows[0] ?? null
}

export async function searchPeople(q: string): Promise<PersonRow[]> {
  return check(await sb().rpc('search_people', { q: q.slice(0, 40) })) as PersonRow[]
}

/** Leaves the feed: your photos, then your profile (which takes your posts, props, comments and follows with it). */
export async function leaveFeed(): Promise<void> {
  const id = await myId()
  const files = (await sb().storage.from(BUCKET).list(id, { limit: 1000 })).data ?? []
  if (files.length) await sb().storage.from(BUCKET).remove(files.map((f) => `${id}/${f.name}`))
  check(await sb().from('profiles').delete().eq('user_id', id))
}

// ---------- Follows, blocks, reports ----------

export async function follow(userId: string) {
  check(await sb().from('follows').insert({ followee: userId }))
}
export async function unfollow(userId: string) {
  const id = await myId()
  check(await sb().from('follows').delete().eq('follower', id).eq('followee', userId))
}
export async function block(userId: string) {
  check(await sb().from('blocks').insert({ blocked: userId }))
}
export async function unblock(userId: string) {
  const id = await myId()
  check(await sb().from('blocks').delete().eq('blocker', id).eq('blocked', userId))
}
/** People you've blocked, newest first. */
export async function listBlocked(): Promise<Author[]> {
  const id = await myId()
  const rows = check(
    await sb().from('blocks').select('created_at, profiles!blocks_blocked_fkey(user_id, handle, display_name, avatar_url)').eq('blocker', id).order('created_at', { ascending: false }),
  ) as unknown as { profiles: Author | null }[]
  return rows.map((r) => r.profiles).filter((a): a is Author => !!a)
}
export async function report(target: { postId: string } | { commentId: string }, reason: ReportReason) {
  const row: { reason: ReportReason; post_id?: string; comment_id?: string } =
    'postId' in target ? { post_id: target.postId, reason } : { comment_id: target.commentId, reason }
  const res = await sb().from('reports').insert(row)
  if (res.error?.code === '23505') return // already reported
  check(res)
}

// ---------- Posts ----------

interface FeedRow extends Author {
  id: string
  kind: PostKind
  source_id: string | null
  title: string
  caption: string
  stats: unknown
  photo_path: string | null
  created_at: string
  props: number
  comments: number
  propped: boolean
}

async function withPhotos(rows: FeedRow[]): Promise<FeedPost[]> {
  const paths = rows.map((r) => r.photo_path).filter((p): p is string => !!p)
  const urls = new Map<string, string>()
  if (paths.length) {
    const { data } = await sb().storage.from(BUCKET).createSignedUrls(paths, 3600)
    for (const d of data ?? []) if (d.path && d.signedUrl) urls.set(d.path, d.signedUrl)
  }
  return rows.map((r) => ({
    ...r,
    stats: cleanStats(r.stats),
    createdAt: Date.parse(r.created_at),
    photoUrl: r.photo_path ? urls.get(r.photo_path) : undefined,
  }))
}

export const PAGE = 15

export async function loadFeed(opts: { scope: 'following' | 'everyone'; author?: string; before?: number }): Promise<FeedPost[]> {
  const rows = check(
    await sb().rpc('feed', {
      scope: opts.scope,
      author: opts.author ?? null,
      single: null,
      before: opts.before ? new Date(opts.before).toISOString() : null,
      page_size: PAGE,
    }),
  ) as FeedRow[]
  return withPhotos(rows)
}

export async function getPost(id: string): Promise<FeedPost | null> {
  const rows = check(await sb().rpc('feed', { scope: 'everyone', author: null, single: id, before: null, page_size: 1 })) as FeedRow[]
  return (await withPhotos(rows))[0] ?? null
}

/** Your post for a workout, if you've shared it. */
export async function myPostFor(sourceId: string): Promise<string | null> {
  const id = await myId()
  const row = check(await sb().from('posts').select('id').eq('user_id', id).eq('source_id', sourceId).maybeSingle())
  return row?.id ?? null
}

/** Posts: the photo first (into your folder), then the post. A photo left behind by a failed post is removed. */
async function createPost(p: { id: string; kind: PostKind; sourceId: string | null; title: string; caption: string; stats: PostStats | Record<string, never>; photo?: Blob }) {
  const uid = await myId()
  const path = p.photo ? `${uid}/${p.id}.jpg` : null
  if (p.photo && path) {
    const up = await sb().storage.from(BUCKET).upload(path, p.photo, { contentType: 'image/jpeg', upsert: true })
    if (up.error) throw new FeedError(p.kind === 'photo' ? 'Couldn’t upload the photo. Try again.' : 'Couldn’t upload the photo. Try again, or post without it.')
  }
  const res = await sb()
    .from('posts')
    .insert({ id: p.id, kind: p.kind, source_id: p.sourceId, title: p.title.trim(), caption: p.caption.trim(), stats: p.stats, photo_path: path })
  if (res.error) {
    if (path) await sb().storage.from(BUCKET).remove([path])
    if (res.error.code === '23505') throw new FeedError('You’ve already shared this workout.')
    throw res.error
  }
}

/** Shares a finished workout, with an optional photo. */
export function sharePost(p: { id: string; sourceId: string; title: string; caption: string; stats: PostStats; photo?: Blob }): Promise<void> {
  return createPost({ ...p, kind: 'workout' })
}

/** Posts a photo with a caption (no workout attached). */
export function postPhoto(p: { id: string; caption: string; photo: Blob }): Promise<void> {
  return createPost({ ...p, kind: 'photo', sourceId: null, title: '', stats: {} })
}

export async function editPost(id: string, patch: { title: string; caption: string }) {
  check(await sb().from('posts').update({ title: patch.title.trim(), caption: patch.caption.trim() }).eq('id', id))
}

export async function deletePost(post: Pick<FeedPost, 'id' | 'photo_path'>) {
  check(await sb().from('posts').delete().eq('id', post.id))
  if (post.photo_path) await sb().storage.from(BUCKET).remove([post.photo_path])
}

// ---------- Props and comments ----------

export async function setProps(postId: string, on: boolean) {
  if (on) {
    const res = await sb().from('props').insert({ post_id: postId })
    if (res.error && res.error.code !== '23505') throw res.error
  } else {
    const id = await myId()
    check(await sb().from('props').delete().eq('post_id', postId).eq('user_id', id))
  }
}

export async function listProps(postId: string): Promise<Author[]> {
  const rows = check(
    await sb().from('props').select('created_at, profiles(user_id, handle, display_name, avatar_url)').eq('post_id', postId).order('created_at', { ascending: false }).limit(50),
  ) as unknown as { profiles: Author | null }[]
  return rows.map((r) => r.profiles).filter((a): a is Author => !!a)
}

export async function listComments(postId: string): Promise<FeedComment[]> {
  const rows = check(
    await sb()
      .from('comments')
      .select('id, post_id, body, created_at, profiles(user_id, handle, display_name, avatar_url)')
      .eq('post_id', postId)
      .order('created_at', { ascending: true })
      .limit(200),
  ) as unknown as { id: string; post_id: string; body: string; created_at: string; profiles: Author | null }[]
  return rows
    .filter((r) => r.profiles)
    .map((r) => ({ id: r.id, post_id: r.post_id, body: r.body, createdAt: Date.parse(r.created_at), author: r.profiles! }))
}

export async function addComment(postId: string, body: string): Promise<void> {
  check(await sb().from('comments').insert({ post_id: postId, body: body.trim().slice(0, 500) }))
}

export async function deleteComment(id: string) {
  check(await sb().from('comments').delete().eq('id', id))
}

// ---------- Photos ----------

/**
 * Makes a photo ready to share: at most 1080 px on the long side, re-encoded as JPEG. Re-encoding drops
 * everything but the pixels, including the location a phone camera writes into the file.
 */
export async function preparePhoto(file: Blob, maxSide = 1080): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  for (const quality of [0.82, 0.7, 0.55]) {
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality))
    if (blob && blob.size <= 1_000_000) return blob
  }
  throw new FeedError('That photo is too large. Try another one.')
}
