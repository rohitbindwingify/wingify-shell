import { useMemo } from "react";
import { useLocation } from "react-router-dom";
import { useShallow } from "zustand/react/shallow";
import type { GuideContext } from "@/lib/guideBrain";
import { pageLabel } from "@/lib/nav";
import { useFirstTestStore } from "@/store/firstTestOnboarding";

/** What the guide can "see": route, page name and first-test progress. */
export function useGuideContext(): GuideContext {
  const { pathname, search } = useLocation();
  const firstTest = useFirstTestStore(
    useShallow((s) => ({
      domain: s.domain,
      siteAdded: s.siteAdded,
      codeCopied: s.codeCopied,
      codeInstalled: s.codeInstalled,
      verify: s.verify,
      testType: s.testType,
      testUrl: s.testUrl,
      goalId: s.goalId,
      configured: s.configured,
      launched: s.launched,
      openStep: s.openStep,
    }))
  );
  return useMemo(
    () => ({ pathname, search, pageLabel: pageLabel(pathname), firstTest }),
    [pathname, search, firstTest]
  );
}
