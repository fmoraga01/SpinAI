"use client";

import { TeamMember } from "@/lib/types";
import { colorForMember } from "@/lib/vacationColors";

interface Props {
  members: TeamMember[];
  selectedMemberIds: Set<string> | null; // null = todos
  onToggleMember: (id: string) => void;
  onSelectAllMembers: () => void;
}

function Chip({
  active,
  color,
  onClick,
  children,
}: {
  active: boolean;
  color: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 transition-all duration-150"
      style={{
        padding: "5px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 500,
        color: active ? "#fff" : "#9CA3AF",
        background: active ? color + "26" : "transparent",
        border: "1px solid " + (active ? color + "66" : "var(--color-border)"),
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ width: 7, height: 7, borderRadius: "50%", background: color, flexShrink: 0, opacity: active ? 1 : 0.5 }} />
      {children}
    </button>
  );
}

export default function FiltersBar({
  members,
  selectedMemberIds,
  onToggleMember,
  onSelectAllMembers,
}: Props) {
  return (
    <div
      className="flex flex-wrap items-center gap-4"
      style={{
        background: "var(--color-surface-elevated)",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-md)",
        padding: "12px 14px",
      }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span style={{ fontSize: 11, fontWeight: 600, color: "#4B5563", textTransform: "uppercase", letterSpacing: "0.04em", marginRight: 2 }}>
          Equipo
        </span>
        <button
          onClick={onSelectAllMembers}
          style={{
            padding: "5px 10px",
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 500,
            color: selectedMemberIds === null ? "#fff" : "#9CA3AF",
            background: selectedMemberIds === null ? "#2C40FF26" : "transparent",
            border: "1px solid " + (selectedMemberIds === null ? "#2C40FF66" : "var(--color-border)"),
            cursor: "pointer",
          }}
        >
          Todos
        </button>
        {members.map((m) => (
          <Chip
            key={m.id}
            active={selectedMemberIds !== null && selectedMemberIds.has(m.id)}
            color={colorForMember(m.id, m.name)}
            onClick={() => onToggleMember(m.id)}
          >
            {m.name}
          </Chip>
        ))}
      </div>
    </div>
  );
}
