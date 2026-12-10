/* New file: active Commerce site for the standalone Commerce shell's site switcher. */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { COMMERCE_SITES } from "@/data/commerceSites";

type CommerceSiteState = {
  siteId: string;
  setSiteId: (siteId: string) => void;
};

export const useCommerceSiteStore = create<CommerceSiteState>()(
  persist(
    (set) => ({
      siteId: COMMERCE_SITES[0].siteId,
      setSiteId: (siteId) => set({ siteId }),
    }),
    { name: "commerce-site-v1" }
  )
);
