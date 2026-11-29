"use client";

import {
  BadgeCheckIcon,
  BellIcon,
  ChevronsUpDownIcon,
  CreditCardIcon,
  LogOutIcon,
  SparklesIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-09 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The signed-in artist and their account menu, at the foot of the icon rail. Only the items given a
// handler are drawn; with none, the user is shown without a menu.

/** The fallback's letters: the first letter of each of the first two words of the name. */
function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

/** What the account menu's items do; an item without its handler is not drawn. */
export interface NavUserActions {
  /** "Upgrade to Pro". */
  onUpgrade?: () => void;
  /** "Account". */
  onAccount?: () => void;
  /** "Billing". */
  onBilling?: () => void;
  /** "Notifications". */
  onNotifications?: () => void;
  /** "Log out". */
  onLogout?: () => void;
}

export interface NavUserProps extends NavUserActions {
  user: {
    name: string;
    email: string;
    avatar: string;
  };
}

export function NavUser({
  user,
  onUpgrade,
  onAccount,
  onBilling,
  onNotifications,
  onLogout,
}: NavUserProps) {
  const { isMobile } = useSidebar();
  // Two elements, not a fragment, so the trigger's children (and the avatar's useId seed) stay
  // as they were.
  const avatar = (
    <Avatar>
      {user.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
      <AvatarFallback>{initials(user.name)}</AvatarFallback>
    </Avatar>
  );
  const text = (
    <div className="grid flex-1 text-left text-sm leading-tight">
      <span className="truncate font-medium">{user.name}</span>
      <span className="truncate text-xs">{user.email}</span>
    </div>
  );
  const account = [
    onAccount && { key: "account", onClick: onAccount, icon: <BadgeCheckIcon />, label: "Account" },
    onBilling && { key: "billing", onClick: onBilling, icon: <CreditCardIcon />, label: "Billing" },
    onNotifications && {
      key: "notifications",
      onClick: onNotifications,
      icon: <BellIcon />,
      label: "Notifications",
    },
  ].filter((item) => !!item);
  if (!(onUpgrade || account.length > 0 || onLogout)) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          {/* Not a button: the menu button's layout without its hover and press feedback. */}
          <div className="flex h-12 w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-0! md:h-8 md:p-0">
            {avatar}
            {text}
          </div>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" className="md:h-8 md:p-0" />}>
            {avatar}
            {text}
            <ChevronsUpDownIcon className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-fit"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  {avatar}
                  {text}
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            {onUpgrade ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={onUpgrade}>
                    <SparklesIcon />
                    Upgrade to Pro
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </>
            ) : null}
            {account.length > 0 ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  {account.map((item) => (
                    <DropdownMenuItem key={item.key} onClick={item.onClick}>
                      {item.icon}
                      {item.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </>
            ) : null}
            {onLogout ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onLogout}>
                  <LogOutIcon />
                  Log out
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
