"use client";

import { useEffect, useState } from "react";

type Role = "school_admin" | "teacher" | "student" | "parent";

const menus: Record<Role, { title: string; items: { label: string; href: string; icon: string }[] }> = {
  school_admin: {
    title: "School administration",
    items: [
      { label: "Overview", href: "/dashboard", icon: "⌂" },
      { label: "Academic administration", href: "/dashboard/academics", icon: "▦" },
      { label: "People management", href: "/dashboard/people", icon: "♙" },
      { label: "Curriculum & subjects", href: "/dashboard/curriculum", icon: "▤" },
      { label: "Attendance", href: "/dashboard/attendance", icon: "✓" },
      { label: "Timetable", href: "/dashboard/timetable", icon: "▦" },
      { label: "Assessments & results", href: "/dashboard/assessments", icon: "▧" },
      { label: "Communications", href: "/dashboard/communications", icon: "◉" },
      { label: "Bulk messaging", href: "/dashboard/bulk-messaging", icon: "✉" },
    ],
  },
  teacher: {
    title: "Teacher workspace",
    items: [
      { label: "Overview", href: "/teacher", icon: "⌂" },
      { label: "My classes", href: "/teacher#my-classes", icon: "♙" },
      { label: "Timetable", href: "/teacher#schedule", icon: "▦" },
      { label: "Attendance", href: "/teacher#attendance", icon: "✓" },
      { label: "Assessments & results", href: "/teacher#assessments", icon: "▧" },
      { label: "Schemes of work & lesson plans", href: "/teacher#planning", icon: "▤" },
      { label: "Notifications", href: "/teacher#notifications", icon: "◉" },
    ],
  },
  student: {
    title: "Student workspace",
    items: [
      { label: "Overview", href: "/student", icon: "⌂" },
      { label: "My timetable", href: "/student#schedule", icon: "▦" },
      { label: "Assignments & results", href: "/student#learning", icon: "▧" },
      { label: "Notifications", href: "/student#notifications", icon: "◉" },
    ],
  },
  parent: {
    title: "Parent workspace",
    items: [
      { label: "Overview", href: "/parent", icon: "⌂" },
      { label: "My children", href: "/parent#children", icon: "♙" },
      { label: "Attendance & progress", href: "/parent#progress", icon: "▧" },
      { label: "Notifications", href: "/parent#notifications", icon: "◉" },
    ],
  },
};

export default function WorkspaceNavigation({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const menu = menus[role];

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="workspace-menu-trigger"
        aria-label="Open workspace menu"
        aria-expanded={open}
        aria-controls="workspace-navigation-drawer"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="workspace-menu-lines" aria-hidden="true"><i /><i /><i /></span>
        <span>Menu</span>
      </button>
      {open ? (
        <div className="workspace-menu-layer">
          <button className="workspace-menu-backdrop" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside id="workspace-navigation-drawer" className="workspace-menu-drawer" aria-label={menu.title}>
            <div className="workspace-menu-heading">
              <div><span className="eyebrow">Darasani Enterprise</span><strong>{menu.title}</strong></div>
              <button type="button" className="workspace-menu-close" aria-label="Close menu" onClick={() => setOpen(false)}>×</button>
            </div>
            <nav className="workspace-menu-items">
              {menu.items.map((item) => (
                <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
                  <span className="workspace-menu-icon" aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                  <span className="workspace-menu-chevron" aria-hidden="true">›</span>
                </a>
              ))}
            </nav>
            <div className="workspace-menu-footer">Your access is determined by your school role.</div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
