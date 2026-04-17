import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { useQuery } from "@tanstack/react-query";
import { normaliseTier } from "@shared/subscriptions";
import { LayoutDashboard, Award, User, LogOut, Ship, Users, Shield, Moon, Sun, Eye, ScrollText, FileText, MoreHorizontal, Gamepad2, CreditCard, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function Navigation() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const isStudyRoute = location === "/study" || location.startsWith("/study/");

  const { data: positionCompletions } = useQuery<any[]>({
    queryKey: ["/api/position-completions"],
    queryFn: async () => {
      const res = await fetch("/api/position-completions");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  const activeCoc = positionCompletions
    ?.filter((pc: any) => pc.cocNumber)
    .sort((a: any, b: any) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())[0];
  const displayName = user?.fullName || user?.username || "User";

  const navItems = [
    { label: "Dashboard", href: "/", icon: LayoutDashboard },
    { label: "Sea Time", href: "/sea-time", icon: Ship },
    { label: "Certificates", href: "/certificates", icon: ScrollText },
    { label: "MCA Progress", href: "/mca-progress", icon: Shield },
    { label: "Study", href: "/study", icon: Gamepad2 },
    { label: "Social", href: "/social", icon: Users },
    { label: "Testimonials", href: "/sea-service-documents", icon: FileText },
  ];

  // 3 visible mobile slots: Progress | Study (FAB) | Social  — More moves to top bar
  const mobileNavItems = [
    { label: "Progress", href: "/mca-progress", icon: Shield },
    { label: "Social", href: "/social", icon: Users },
  ];

  const moreNavItems = [
    { label: "Dashboard", href: "/", icon: LayoutDashboard },
    { label: "MCA Progress", href: "/mca-progress", icon: Shield },
    { label: "Social", href: "/social", icon: Users },
    { label: "Sea Time", href: "/sea-time", icon: Ship },
    { label: "Certificates", href: "/certificates", icon: ScrollText },
    { label: "Sea Service Docs", href: "/sea-service-documents", icon: FileText },
    { label: "Profile", href: "/profile", icon: User },
    { label: "Billing", href: "/billing", icon: CreditCard },
    { label: "Import", href: "/import", icon: Upload },
  ];

  const isMoreActive = ["/", "/mca-progress", "/social", "/sea-time", "/certificates", "/sea-service-documents", "/profile", "/billing", "/import"].some(
    (path) => path === "/" ? location === "/" : location === path || location.startsWith(path + "/")
  );

  return (
    <>
      <header
        className={`sticky top-0 z-50 w-full border-b ${isStudyRoute ? "" : "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60"}`}
        style={isStudyRoute ? { background: "#020a18", borderColor: "rgba(255,255,255,0.08)" } : undefined}
      >
        <div className="container mx-auto flex h-14 md:h-16 items-center px-4">
          <Link href="/" className="mr-4 md:mr-8 flex items-center shrink-0">
            <span
              className="font-display text-lg md:text-xl font-bold tracking-tight"
              style={{
                background: "linear-gradient(135deg, #1a7fe3 0%, #06b6d4 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              SeaPath
            </span>
          </Link>

          <nav className="hidden md:flex items-center space-x-6 text-sm font-medium flex-1 justify-start">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center space-x-2 transition-colors hover:text-primary px-2 py-1 rounded-md ${
                  (location === item.href || (item.href !== "/" && location.startsWith(item.href)))
                    ? "text-primary font-semibold bg-primary/10"
                    : isStudyRoute ? "text-white/55 hover:text-white/90" : "text-muted-foreground"
                }`}
                data-testid={`nav-link-${item.label.toLowerCase().replace(' ', '-')}`}
              >
                {item.label === "Study" ? (
                  <span className="nav-icon-wiggle inline-flex">
                    <item.icon className="h-4 w-4" style={{ color: '#3b82f6' }} />
                  </span>
                ) : (
                  <item.icon className="h-4 w-4" />
                )}
                <span className="text-sm">{item.label}</span>
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center space-x-2 md:space-x-4">
            {/* More — mobile top bar only */}
            <button
              onClick={() => setMoreSheetOpen(true)}
              className={`md:hidden flex flex-col items-center justify-center h-8 w-8 rounded-full transition-colors ${
                isMoreActive ? "text-primary" : isStudyRoute ? "text-white/55" : "text-muted-foreground"
              }`}
              aria-label="More"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="h-8 w-8 md:h-9 md:w-9 rounded-full"
              aria-label="Toggle theme"
              title={theme === "light" ? "Switch to dark mode" : theme === "dark" ? "Switch to night mode" : "Switch to light mode"}
            >
              {theme === "light" && <Moon className="h-4 w-4" />}
              {theme === "dark" && <Eye className="h-4 w-4 text-red-400" />}
              {theme === "night" && <Sun className="h-4 w-4" />}
            </Button>
            {user ? (
              <>
                <div className="hidden md:block">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-accent/20 text-accent-foreground dark:text-amber-300 border border-accent/40">
                    {normaliseTier(user.subscriptionTier) ?? user.subscriptionTier}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <Link href="/profile">
                    <Button variant="ghost" className="relative h-8 w-8 md:h-9 md:w-9 rounded-full p-0 ring-offset-background hover:ring-2 hover:ring-primary/40 hover:ring-offset-1 transition-all">
                      <Avatar className="h-8 w-8 md:h-9 md:w-9">
                        {(user as any)?.profilePhoto && <AvatarImage src={(user as any).profilePhoto} alt={displayName} />}
                        <AvatarFallback className="bg-primary/10 text-primary text-xs md:text-sm">
                          {displayName.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </Link>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full text-muted-foreground hover:text-foreground" aria-label="Account menu">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-56 z-[500]" align="end" forceMount>
                      <DropdownMenuLabel className="font-normal">
                        <div className="flex flex-col space-y-1">
                          <p className="text-sm font-medium leading-none">{displayName}</p>
                          {user.rank && <p className="text-xs leading-none text-muted-foreground">{user.rank}</p>}
                          {activeCoc?.cocNumber && (
                            <p className="text-[10px] leading-none text-muted-foreground/70">COC: {activeCoc.cocNumber}</p>
                          )}
                        </div>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link href="/profile" className="cursor-pointer">
                          <User className="mr-2 h-4 w-4" />
                          <span>Profile</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/billing" className="cursor-pointer">
                          <Award className="mr-2 h-4 w-4" />
                          <span>Subscription</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => logout()} className="text-red-600 focus:text-red-600 cursor-pointer">
                        <LogOut className="mr-2 h-4 w-4" />
                        <span>Log out</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </header>

      <nav
        className={`md:hidden fixed bottom-0 left-0 right-0 z-50 border-t safe-area-pb transition-transform duration-300 ease-in-out ${
          isStudyRoute ? "translate-y-full" : "translate-y-0 bg-background/95 backdrop-blur"
        }`}
      >
        <div className="flex items-end justify-around h-14 px-1">
          {/* Left slot: Progress */}
          {mobileNavItems.slice(0, 1).map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors ${
                  isActive ? "text-primary" : isStudyRoute ? "text-white/55" : "text-muted-foreground"
                }`}
                aria-label={item.label}
              >
                <item.icon className={`h-5 w-5 ${isActive ? "text-primary" : ""}`} />
                <span className="text-[10px] leading-tight font-medium">{item.label}</span>
              </Link>
            );
          })}

          {/* Centre Study pill */}
          <Link
            href="/study"
            className="flex items-center justify-center flex-[2] h-full px-2 group"
            aria-label="Study"
          >
            <span
              className={`relative flex items-center justify-center gap-2.5 w-full h-11 rounded-2xl transition-all duration-200 ${
                isStudyRoute ? "scale-[1.02]" : "scale-100 group-active:scale-95"
              }`}
              style={{
                background: "linear-gradient(150deg, #162d6e 0%, #0a1a42 45%, #050d24 100%)",
                boxShadow: isStudyRoute
                  ? "0 0 0 1.5px rgba(96,165,250,0.45), 0 0 20px rgba(59,130,246,0.28), 0 4px 16px rgba(0,0,0,0.6)"
                  : "0 0 0 1px rgba(59,130,246,0.2), 0 0 10px rgba(59,130,246,0.10), 0 4px 12px rgba(0,0,0,0.45)",
              }}
            >
              {/* Radial inner glow */}
              <span
                className="absolute inset-0 rounded-2xl pointer-events-none"
                style={{ background: "radial-gradient(ellipse at 50% 20%, rgba(99,155,255,0.15) 0%, transparent 65%)" }}
              />
              {/* Glossy top highlight */}
              <span
                className="absolute rounded-2xl pointer-events-none"
                style={{ top: 6, left: 24, right: 24, height: 1, background: "linear-gradient(90deg, transparent, rgba(147,197,253,0.30), transparent)" }}
              />
              <span className={`${isStudyRoute ? "" : "nav-icon-wiggle"} inline-flex relative z-10 shrink-0`}>
                <Gamepad2
                  className="h-5 w-5 text-blue-300"
                  style={{ filter: "drop-shadow(0 0 5px rgba(96,165,250,0.55))" }}
                />
              </span>
              <span
                className="relative z-10 text-[11px] font-bold tracking-widest uppercase"
                style={{ color: isStudyRoute ? "rgba(147,197,253,1)" : "rgba(147,197,253,0.75)", letterSpacing: "0.12em" }}
              >
                Study
              </span>
            </span>
          </Link>

          {/* Right slot: Social */}
          {mobileNavItems.slice(1).map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors ${
                  isActive ? "text-primary" : isStudyRoute ? "text-white/55" : "text-muted-foreground"
                }`}
                aria-label={item.label}
              >
                <item.icon className={`h-5 w-5 ${isActive ? "text-primary" : ""}`} />
                <span className="text-[10px] leading-tight font-medium">{item.label}</span>
              </Link>
            );
          })}

        </div>
      </nav>

      <Sheet open={moreSheetOpen} onOpenChange={setMoreSheetOpen}>
        <SheetContent side="bottom" className="p-0 rounded-t-2xl">
          <SheetHeader className="px-6 pt-5 pb-3 border-b">
            <SheetTitle className="text-base font-semibold">More</SheetTitle>
          </SheetHeader>
          <nav className="px-4 py-3 space-y-1 pb-8">
            {moreNavItems.map((item) => {
              const isActive = location === item.href || location.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreSheetOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3.5 rounded-xl transition-colors ${
                    isActive
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-foreground hover:bg-muted/50"
                  }`}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  <span className="font-medium">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </SheetContent>
      </Sheet>
    </>
  );
}
