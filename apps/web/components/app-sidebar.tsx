"use client";

import * as React from "react";
import Link from "next/link";
import { IconClipboardText, IconInbox, IconLayoutDashboard } from "@tabler/icons-react";

import { NavMain } from "~/components/nav-main";
import { NavUser } from "~/components/nav-user";
import { useUser } from "~/hooks/api/auth";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "~/components/ui/sidebar";

const navItems = [
  { title: "Dashboard", url: "/dashboard", icon: IconLayoutDashboard },
  { title: "Forms", url: "/dashboard/forms", icon: IconClipboardText },
  { title: "Responses", url: "/dashboard/responses", icon: IconInbox },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user, isLoading } = useUser();

  const sidebarUser = {
    name: isLoading ? "Loading..." : (user?.fullName ?? "User"),
    email: isLoading ? "" : (user?.email ?? ""),
    avatar: user?.profileImageUrl ?? "",
  };

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="data-[slot=sidebar-menu-button]:p-1.5!">
              <Link href="/dashboard">
                <span className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <IconClipboardText className="size-4!" />
                </span>
                <span className="text-base font-semibold">Form Builder</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navItems} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={sidebarUser} />
      </SidebarFooter>
    </Sidebar>
  );
}
