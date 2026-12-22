import { SpeakingHistorySkeleton } from "@/features/speaking/speaking-history";

/** Safe here, as above Writing's history: this page never answers 404 or redirects. */
export default function SpeakingHistoryLoading() {
  return <SpeakingHistorySkeleton />;
}
