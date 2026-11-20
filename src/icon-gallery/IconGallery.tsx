import React from "react";
import { AbsoluteFill } from "../engine";
import * as Icons from "../shared/icons";
import { Car, Motorcycle, Truck } from "../shared/Vehicles";
import { C, fontFamily } from "../shared/theme";

/**
 * Every shared icon with its name, as one still image:
 *   npm run still -- icon-gallery docs/images/icons.png
 * Browse it in `npm run studio` too.
 */
export const IconGallery: React.FC = () => {
  const icons = Object.entries(Icons).filter(([, v]) => typeof v === "function") as [string, React.FC<{ size: number }>][];
  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily, padding: "40px 60px", boxSizing: "border-box" }}>
      <div style={{ fontSize: 44, fontWeight: 700, color: C.ink, marginBottom: 24 }}>Icons - src/shared/icons.tsx</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "22px 0" }}>
        {icons.map(([name, Icon]) => (
          <Cell key={name} name={name}>
            <Icon size={84} />
          </Cell>
        ))}
        <Cell name="Car">
          <Car width={130} />
        </Cell>
        <Cell name="Motorcycle">
          <Motorcycle width={110} />
        </Cell>
        <Cell name="Truck">
          <Truck width={140} />
        </Cell>
      </div>
    </AbsoluteFill>
  );
};

const Cell: React.FC<{ name: string; children: React.ReactNode }> = ({ name, children }) => (
  <div style={{ width: 200, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
    <div style={{ height: 110, display: "flex", alignItems: "center" }}>{children}</div>
    <div style={{ fontSize: 20, color: C.muted, fontWeight: 600 }}>{name}</div>
  </div>
);
