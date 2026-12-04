import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { useAccount } from './account';
import { type CollectionRole, fetchCollections } from './collections';
import { supabase } from './supabase';

// Sharing a collection (phase 7): invite links, the people in a collection and what they may do, and the name everyone
// is known by. All of it lives on the server (supabase/migrations/20261206120000_sharing.sql) and needs a connection.

/** What someone invited may do: add and change recipes, or only see them. */
export type MemberRole = Exclude<CollectionRole, 'owner'>;

export type SharingProblem = 'offline' | 'failed' | 'limit' | 'nameMissing' | 'used' | 'expired' | 'gone';

export type Person = { userId: string; name: string | null; role: CollectionRole; isMe: boolean };

export type Invite = { id: string; role: MemberRole; expiresAt: string };

export type InviteInfo = {
  status: 'open' | 'used' | 'expired' | 'gone';
  collectionId: string | null;
  /** Null for a default collection that was never renamed: shown after its owner. */
  collectionName: string | null;
  ownerName: string | null;
  /** Everyone in it now, the owner first. */
  people: string[];
  recipeCount: number;
  role: MemberRole | null;
  /** The account opening the link is in the collection already. */
  member: boolean;
};

/** Where links point: this web version, or (iOS and Android) the production web version, which opens them. */
const productionOrigin = 'https://recipe-buddy.expo.app';

export function inviteLink(token: string): string {
  const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : productionOrigin;
  return `${origin}/invite/${token}`;
}

type Failure = { message?: string; name?: string } | null | undefined;

function problemOf(error: Failure): SharingProblem {
  const { message = '', name = '' } = error ?? {};
  if (/invite_limit|member_limit/.test(message)) return 'limit';
  if (message.includes('name_missing')) return 'nameMissing';
  if (message.includes('invite_used')) return 'used';
  if (message.includes('invite_expired')) return 'expired';
  if (message.includes('invite_gone')) return 'gone';
  if (/fetch|network|load failed/i.test(`${message} ${name}`)) return 'offline';
  console.warn('Sharing failed', message);
  return 'failed';
}

type Answer<T> = { data: T; problem: null } | { data: null; problem: SharingProblem };

async function call<T>(name: string, args: Record<string, unknown>): Promise<Answer<T>> {
  try {
    const { data, error } = await supabase().rpc(name, args);
    if (error) return { data: null, problem: problemOf(error) };
    return { data: data as T, problem: null };
  } catch (error) {
    return { data: null, problem: problemOf(error as Error) };
  }
}

/** After a change to who is in a collection, the account's list of collections catches up (sync does it otherwise). */
async function refresh(userId: string) {
  try {
    await fetchCollections(userId);
  } catch {
    // The change went through; the list catches up at the next sync
  }
}

// The account's own name -----------------------------------------------------------------------------------------------

const nameKey = (userId: string) => `profile.name.${userId}`;
// Per account: the name as last known (null: none chosen), or undefined while it was never asked for on this device
const names = new Map<string, string | null>();
const nameListeners = new Set<() => void>();

function readName(userId: string): string | null | undefined {
  if (names.has(userId)) return names.get(userId);
  try {
    const stored = localStorage.getItem(nameKey(userId));
    if (stored !== null) {
      names.set(userId, stored);
      return stored;
    }
  } catch {
    // Asked from the server below
  }
  return undefined;
}

function keepName(userId: string, name: string | null) {
  names.set(userId, name);
  try {
    if (name === null) localStorage.removeItem(nameKey(userId));
    else localStorage.setItem(nameKey(userId), name);
  } catch {
    // Asked from the server again next time
  }
  nameListeners.forEach((listener) => listener());
}

function subscribeName(listener: () => void) {
  nameListeners.add(listener);
  return () => {
    nameListeners.delete(listener);
  };
}

const asking = new Set<string>();

/**
 * The name the signed-in account is known by to the people it shares with: a string, null when none was chosen yet,
 * or undefined while it is being asked for.
 */
export function useMyName(): string | null | undefined {
  const account = useAccount();
  const userId = account.status === 'signedIn' ? account.userId : null;
  const name = useSyncExternalStore(
    subscribeName,
    () => (userId ? readName(userId) : null),
    () => undefined,
  );
  useEffect(() => {
    if (!userId || asking.has(userId)) return;
    asking.add(userId);
    call<string | null>('my_name', {}).then(({ data, problem }) => {
      asking.delete(userId);
      if (!problem) keepName(userId, data);
    });
  }, [userId]);
  return name;
}

export async function setMyName(userId: string, name: string): Promise<SharingProblem | null> {
  const { problem } = await call('set_my_name', { p_name: name.trim() });
  if (problem) return problem;
  keepName(userId, name.trim());
  await refresh(userId);
  return null;
}

export function forgetMyName(userId: string) {
  keepName(userId, null);
  names.delete(userId);
}

// Invites --------------------------------------------------------------------------------------------------------------

/**
 * The invite link to a collection of the account's own for a role: the open one if there is one (so inviting again
 * shares the same link until someone joins with it), otherwise a new one.
 */
export async function createInvite(collectionId: string, role: MemberRole): Promise<Answer<string>> {
  const answer = await call<string>('create_invite', { p_collection: collectionId, p_role: role });
  return answer.problem ? answer : { data: inviteLink(answer.data), problem: null };
}

export async function openInvites(collectionId: string): Promise<Answer<Invite[]>> {
  const answer = await call<{ id: string; role: MemberRole; expires_at: string }[]>('collection_invites', {
    p_collection: collectionId,
  });
  if (answer.problem) return answer;
  return { data: (answer.data ?? []).map((row) => ({ id: row.id, role: row.role, expiresAt: row.expires_at })), problem: null };
}

const dayMs = 24 * 60 * 60 * 1000;

/** Whole days an open invite has left, counted from `now`; 0 on its last day. */
export function daysLeftOf(invite: Invite, now: number): number {
  const left = new Date(invite.expiresAt).getTime() - now;
  return left < dayMs ? 0 : Math.ceil(left / dayMs);
}

export async function cancelInvite(id: string): Promise<SharingProblem | null> {
  return (await call('cancel_invite', { p_id: id })).problem;
}

type InfoRow = {
  status: InviteInfo['status'];
  collection_id: string | null;
  collection_name: string | null;
  owner_name: string | null;
  people: string[] | null;
  recipe_count: number | null;
  role: MemberRole | null;
  member: boolean;
};

/** What an invite link opens. Works signed out too. */
export async function inviteInfo(token: string): Promise<Answer<InviteInfo>> {
  const answer = await call<InfoRow[]>('invite_info', { p_token: token });
  if (answer.problem) return answer;
  const row = answer.data?.[0];
  if (!row) return { data: null, problem: 'gone' };
  return {
    data: {
      status: row.status,
      collectionId: row.collection_id,
      collectionName: row.collection_name,
      ownerName: row.owner_name,
      people: row.people ?? [],
      recipeCount: row.recipe_count ?? 0,
      role: row.role,
      member: row.member,
    },
    problem: null,
  };
}

/** Joins the collection of an invite. Answers the collection's id. */
export async function acceptInvite(userId: string, token: string): Promise<Answer<string>> {
  const answer = await call<string>('accept_invite', { p_token: token });
  if (!answer.problem) await refresh(userId);
  return answer;
}

// People ---------------------------------------------------------------------------------------------------------------

export async function collectionPeople(collectionId: string): Promise<Answer<Person[]>> {
  const answer = await call<{ user_id: string; name: string | null; role: CollectionRole; is_me: boolean }[]>(
    'collection_people',
    { p_collection: collectionId },
  );
  if (answer.problem) return answer;
  return {
    data: (answer.data ?? []).map((row) => ({ userId: row.user_id, name: row.name, role: row.role, isMe: row.is_me })),
    problem: null,
  };
}

export async function setMemberRole(userId: string, collectionId: string, personId: string, role: MemberRole) {
  const { problem } = await call('set_member_role', { p_collection: collectionId, p_user: personId, p_role: role });
  if (!problem) await refresh(userId);
  return problem;
}

/** The owner removes someone, or (with the account's own id) someone leaves. */
export async function removeMember(userId: string, collectionId: string, personId: string) {
  const { problem } = await call('remove_member', { p_collection: collectionId, p_user: personId });
  if (!problem) await refresh(userId);
  return problem;
}
