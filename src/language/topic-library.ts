import { z } from "zod";

import { TOPIC_LABEL } from "./filter-labels";
import { TOPICS, type Topic } from "./schema/vocabulary";

/** The topic filter that the Writing and Speaking libraries share. Pure. */

export type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Reads `?topic=`. Each view has one URL, so an unknown topic, a repeated parameter or any other
 * parameter isn't canonical, and the page redirects to `canonical`. A repeated topic keeps its
 * first value when that is a topic.
 */
export function readTopicUrl(params: SearchParams, href: (topic: Topic | null) => string) {
  const first = Array.isArray(params.topic) ? params.topic[0] : params.topic;
  const topic = z.enum(TOPICS).safeParse(first).data ?? null;
  const given = Object.entries(params).filter(([, value]) => value !== undefined);
  const isCanonical =
    given.length === 0 || (given.length === 1 && topic !== null && params.topic === topic);
  return { topic, canonical: href(topic), isCanonical };
}

export type TopicFilter = { topic: Topic | null; label: string; count: number };

/**
 * The filter row: All, then each topic that has an entry, so no filter leads nowhere. The current
 * topic stays in the row even with no entries, because its URL can still be opened.
 */
export function topicFilters(items: { topic: Topic }[], current: Topic | null): TopicFilter[] {
  const topics = TOPICS.map((topic) => ({
    topic,
    label: TOPIC_LABEL[topic],
    count: items.filter((item) => item.topic === topic).length,
  }));
  return [
    { topic: null, label: "All", count: items.length },
    ...topics.filter(({ topic, count }) => count > 0 || topic === current),
  ];
}
