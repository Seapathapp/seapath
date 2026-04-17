import { studyDb } from "../storage/studyDb";

const BOOKMARK_KEY = "colregs-bookmarks";

export async function getBookmarkedRuleIds(): Promise<string[]> {
  const meta = await studyDb.contentMeta.get(BOOKMARK_KEY);
  if (!meta) return [];
  try {
    return JSON.parse(meta.value) as string[];
  } catch {
    return [];
  }
}

export async function toggleRuleBookmark(ruleId: string): Promise<boolean> {
  const current = await getBookmarkedRuleIds();
  let next: string[];
  let isNowBookmarked: boolean;
  if (current.includes(ruleId)) {
    next = current.filter((id) => id !== ruleId);
    isNowBookmarked = false;
  } else {
    next = [...current, ruleId];
    isNowBookmarked = true;
  }
  await studyDb.contentMeta.put({
    key: BOOKMARK_KEY,
    value: JSON.stringify(next),
    updatedAt: new Date().toISOString(),
  });
  return isNowBookmarked;
}

export async function isRuleBookmarked(ruleId: string): Promise<boolean> {
  const ids = await getBookmarkedRuleIds();
  return ids.includes(ruleId);
}
