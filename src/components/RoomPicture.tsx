import type { CSSProperties } from "react";
import { boardSize, type MapId } from "@/game/engine";
import { MapPreview } from "@/components/MapPreview";

/** The real board, whole, in a brass frame that fits it: before the night, the room itself is the picture. */
export function RoomPicture({ map }: { map: MapId }) {
  const { w, h } = boardSize(map);
  return (
    <div className="b-intro-view">
      <div className="b-intro-frame" style={{ "--ratio": w / h, "--turn": h / w } as CSSProperties}>
        <MapPreview map={map} />
      </div>
    </div>
  );
}
