"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type Role = "school_admin" | "teacher" | "student" | "parent";
type MenuItem = { key: string; label: string; href: string; icon: string };

const menus: Record<Role, { title: string; items: MenuItem[] }> = {
  school_admin: {
    title: "School administration",
    items: [
      { key: "overview", label: "Overview", href: "/dashboard", icon: "⌂" },
      { key: "academics", label: "Academic administration", href: "/dashboard/academics", icon: "▦" },
      { key: "people", label: "People management", href: "/dashboard/people", icon: "♙" },
      { key: "health-welfare", label: "Learner health & welfare", href: "/dashboard/health-welfare", icon: "♡" },
      { key: "school-operations", label: "School operations", href: "/dashboard/school-operations", icon: "⌂" },
      { key: "curriculum", label: "Curriculum & subjects", href: "/dashboard/curriculum", icon: "▤" },
      { key: "competencies", label: "CBE competency portfolios", href: "/dashboard/competencies", icon: "✧" },
      { key: "reports", label: "Academic reports", href: "/dashboard/reports", icon: "▥" },
      { key: "assistant", label: "AI learning assistant", href: "/dashboard/assistant", icon: "✦" },
      { key: "attendance", label: "Attendance", href: "/dashboard/attendance", icon: "✓" },
      { key: "timetable", label: "Timetable", href: "/dashboard/timetable", icon: "▦" },
      { key: "assessments", label: "Assessments & results", href: "/dashboard/assessments", icon: "▧" },
      { key: "communications", label: "Communications", href: "/dashboard/communications", icon: "◉" },
      { key: "bulk-messaging", label: "Bulk messaging", href: "/dashboard/bulk-messaging", icon: "✉" },
    ],
  },
  teacher: {
    title: "Teacher workspace",
    items: [
      { key: "overview", label: "Overview", href: "/teacher", icon: "⌂" },
      { key: "classes", label: "My classes", href: "/teacher?view=classes", icon: "♙" },
      { key: "schedule", label: "Timetable", href: "/teacher?view=schedule", icon: "▦" },
      { key: "attendance", label: "Attendance", href: "/teacher?view=attendance", icon: "✓" },
      { key: "assessments", label: "Assessments & results", href: "/teacher?view=assessments", icon: "▧" },
      { key: "planning", label: "Schemes of work & lesson plans", href: "/teacher?view=planning", icon: "▤" },
      { key: "resources", label: "Learning resources", href: "/teacher?view=resources", icon: "▧" },
      { key: "competencies", label: "Competency portfolios", href: "/teacher?view=competencies", icon: "✧" },
      { key: "reports", label: "Academic reports", href: "/teacher?view=reports", icon: "▥" },
      { key: "assistant", label: "AI learning assistant", href: "/teacher?view=assistant", icon: "✦" },
      { key: "notifications", label: "Notifications", href: "/teacher?view=notifications", icon: "◉" },
    ],
  },
  student: {
    title: "Student workspace",
    items: [
      { key: "overview", label: "Overview", href: "/student", icon: "⌂" },
      { key: "schedule", label: "My timetable", href: "/student?view=schedule", icon: "▦" },
      { key: "learning", label: "Assignments & results", href: "/student?view=learning", icon: "▧" },
      { key: "resources", label: "Learning resources", href: "/student?view=resources", icon: "▤" },
      { key: "portfolio", label: "My competency portfolio", href: "/student?view=portfolio", icon: "✧" },
      { key: "reports", label: "My academic reports", href: "/student?view=reports", icon: "▥" },
      { key: "assistant", label: "AI learning assistant", href: "/student?view=assistant", icon: "✦" },
      { key: "notifications", label: "Notifications", href: "/student?view=notifications", icon: "◉" },
    ],
  },
  parent: {
    title: "Parent workspace",
    items: [
      { key: "overview", label: "Overview", href: "/parent", icon: "⌂" },
      { key: "children", label: "My children", href: "/parent?view=children", icon: "♙" },
      { key: "progress", label: "Attendance & progress", href: "/parent?view=progress", icon: "▧" },
      { key: "portfolio", label: "Competency portfolios", href: "/parent?view=portfolio", icon: "✧" },
      { key: "reports", label: "Academic reports", href: "/parent?view=reports", icon: "▥" },
      { key: "notifications", label: "Notifications", href: "/parent?view=notifications", icon: "◉" },
    ],
  },
};

export default function WorkspaceNavigation({
  role,
  currentView = "overview",
}: {
  role: Role;
  currentView?: string;
}) {
  const [open, setOpen] = useState(false);
  const menu = menus[role];
  const pathname = usePathname();
  const activeKey = role === "school_admin"
    ? menu.items.find((item) => item.href === pathname)?.key ?? currentView
    : currentView;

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
                <a
                  key={item.key}
                  href={item.href}
                  aria-current={activeKey === item.key ? "page" : undefined}
                  onClick={() => setOpen(false)}
                >
                  <span className="workspace-menu-icon" aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                  <span className="workspace-menu-chevron" aria-hidden="true">›</span>
                </a>
              ))}
            </nav>
            <div className="workspace-menu-footer">Select a module to display it on your workspace.</div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
