import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Logo } from "@/components/Logo";
import {
  LayoutDashboard,
  MessagesSquare,
  FolderOpenDot,
  History,
  Bookmark,
  User,
  Settings,
  MessageSquareHeart,
  LogOut,
  Users,
  BellRing,
  BarChart3,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "@/providers/AppProviders";
import { ThemeToggle } from "@/components/ThemeLangControls";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const USER_NAV = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard },
  { to: "/app/ask", label: "Ask Anything", icon: MessagesSquare },
  { to: "/app/repository", label: "Document Repository", icon: FolderOpenDot },
  { to: "/app/chats", label: "Chat History", icon: History },
  { to: "/app/bookmarks", label: "Bookmarks", icon: Bookmark },
  { to: "/app/profile", label: "Profile", icon: User },
  { to: "/app/settings", label: "Settings", icon: Settings },
];
const ADMIN_NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/users", label: "Users", icon: Users },
  {
    to: "/admin/repository",
    label: "Document Repository",
    icon: FolderOpenDot,
  },
  { to: "/admin/alerts", label: "Alerts", icon: BellRing },
  { to: "/admin/risk", label: "AI Risk Predictor", icon: ShieldAlert },
  { to: "/admin/analytics", label: "Analytics & Reports", icon: BarChart3 },
  { to: "/admin/feedback", label: "Feedback", icon: MessageSquareHeart },
  { to: "/admin/profile", label: "Profile", icon: User },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

function NavList({ items }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <SidebarMenu>
      {items.map((item) => {
        const active =
          item.to === "/app" || item.to === "/admin"
            ? pathname === item.to
            : pathname.startsWith(item.to);
        return (
          <SidebarMenuItem key={item.to}>
            <SidebarMenuButton asChild isActive={active} tooltip={item.label}>
              <Link to={item.to}>
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

function AppSidebar({ role }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const items = role === "admin" ? ADMIN_NAV : USER_NAV;
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 py-3">
        <Logo />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>
            {role === "admin" ? "Admin" : "Workspace"}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <NavList items={items} />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => {
                logout();
                navigate({ to: "/login" });
              }}
              tooltip="Logout"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="px-2 py-2 text-[10px] text-muted-foreground">
          {user?.email}
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

function HeaderBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const initials =
    user?.name
      ?.split(" ")
      .map((s) => s[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() ?? "PP";
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur">
      <SidebarTrigger />
      <div className="ml-auto flex items-center gap-1">
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-9 gap-2 pl-1 pr-2">
              <Avatar className="h-7 w-7">
                {user?.avatar && (
                  <AvatarImage src={user.avatar} alt={user.name} />
                )}
                <AvatarFallback className="text-xs">{initials}</AvatarFallback>
              </Avatar>
              <span className="hidden text-sm font-medium md:inline">
                {user?.name}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel>
              <div className="font-medium">{user?.name}</div>
              <div className="text-xs text-muted-foreground">{user?.email}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link
                to={user?.role === "admin" ? "/admin/profile" : "/app/profile"}
              >
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link
                to={
                  user?.role === "admin" ? "/admin/settings" : "/app/settings"
                }
              >
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                logout();
                navigate({ to: "/login" });
              }}
            >
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

export function AppShell({ role, children }) {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar role={role} />
        <div className="flex flex-1 flex-col">
          <HeaderBar />
          <main className="flex-1 p-4 md:p-6">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}

export function RoleGuard({ role, children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => setHydrated(true), []);
  useEffect(() => {
    if (!hydrated) return;
    if (!user) navigate({ to: "/login" });
    else if (user.role !== role)
      navigate({ to: user.role === "admin" ? "/admin" : "/app" });
  }, [hydrated, navigate, role, user]);

  if (!hydrated || !user || user.role !== role) return null;
  return <>{children}</>;
}

export function BackButton({ to, label = "Back" }) {
  const navigate = useNavigate();
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => (to ? navigate({ to }) : history.back())}
      className="mb-3 -ml-2"
    >
      ← {label}
    </Button>
  );
}
