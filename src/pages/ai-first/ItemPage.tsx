// @summary /home/items/:id — one item as a shareable page (links from Slack, email, product strips). Same card, opened.

import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ItemCard } from "@/components/ai-first/ItemCard";
import { useLiveItem } from "@/components/ai-first/items";
import { AiPage } from "@/components/ai-first/parts";
import { itemById } from "@/data/aiFirst";

export default function ItemPage() {
  const { id = "" } = useParams();
  const live = useLiveItem(id);
  const item = itemById(id);
  return (
    <AiPage
      title={item ? `${item.kind} · ${item.area}` : "Not found"}
      subtitle={live ? undefined : item ? "This was set aside. Wingz will bring it back if it gets worse." : "This item doesn't exist or was removed."}
      actions={
        <Button size="sm" variant="ghost" asChild>
          <Link to="/home/wingz">Back to Home</Link>
        </Button>
      }
    >
      {live && (
        <div className="max-w-3xl">
          <ItemCard live={live} defaultOpen />
        </div>
      )}
    </AiPage>
  );
}
