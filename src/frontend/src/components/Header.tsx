import { useQueryClient } from "@tanstack/react-query";
import {
  Coins,
  LogIn,
  LogOut,
  Moon,
  Pencil,
  Search,
  Sun,
  UserRound,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useState } from "react";
import { Avatar, AvatarFallback } from "../components/ui/avatar";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { useAudio } from "../hooks/useAudio";
import { useInternetIdentity } from "../hooks/useInternetIdentity";
import { cn } from "../lib/utils";
import { useTranslation } from "../locales";
import { EditNameDialog } from "./EditNameDialog";

interface HeaderProps {
  userName: string;
  variant?: "menu" | "default";
  coins?: number;
  isGuest?: boolean;
  onGuestLogin?: () => void;
}

export function Header({
  userName,
  variant = "default",
  coins = 0,
  isGuest = false,
  onGuestLogin,
}: HeaderProps) {
  const queryClient = useQueryClient();
  const { clear } = useInternetIdentity();
  const [editNameDialogOpen, setEditNameDialogOpen] = useState(false);
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const { playToggle, playTap } = useAudio();

  const isMenu = variant === "menu";

  const handleLogout = () => {
    playTap();
    queryClient.clear();
    clear();
  };

  return (
    <>
      <header className="px-3 py-3 relative z-20">
        <div
          className={cn(
            "flex items-center justify-between sm:bg-transparent sm:rounded-none sm:border-0 sm:shadow-none sm:p-0",
            !isMenu &&
              "bg-card rounded-lg border border-border px-1.5 py-1 shadow-sm",
          )}
        >
          {!isMenu && (
            <div className="flex items-center gap-1.5 whitespace-nowrap px-2 sm:bg-card sm:rounded-lg sm:border sm:border-border sm:px-2.5 sm:py-1.5 sm:shadow-sm">
              <Search className="w-4 h-4 text-primary shrink-0" />
              <span className="hidden sm:inline text-base font-semibold">
                {t("header.title")}
              </span>
            </div>
          )}

          <div
            className={cn(
              "flex items-center gap-1.5 ml-auto sm:bg-card sm:rounded-lg sm:border sm:border-border sm:px-1.5 sm:py-1 sm:shadow-sm",
              isMenu &&
                "bg-card rounded-lg border border-border px-1.5 py-1 shadow-sm",
            )}
          >
            {isGuest && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                onClick={onGuestLogin}
                data-ocid="header.guest_sign_in_button"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </Button>
            )}
            <div className="flex items-center gap-1.5 px-2">
              <Coins className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-foreground tabular-nums">
                {coins}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={() => {
                playToggle();
                setTheme(theme === "dark" ? "light" : "dark");
              }}
              data-ocid="header.theme_toggle"
            >
              <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
              <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
              <span className="sr-only">Toggle theme</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="relative h-8 w-8 rounded-full p-0"
                  data-ocid="header.user_menu_button"
                >
                  <Avatar className="h-8 w-8 cursor-pointer">
                    <AvatarFallback
                      className={cn(
                        "text-xs",
                        isGuest
                          ? "bg-muted text-muted-foreground"
                          : "bg-primary text-primary-foreground",
                      )}
                    >
                      {isGuest ? (
                        <UserRound className="h-4 w-4" />
                      ) : (
                        userName.charAt(0).toUpperCase()
                      )}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="flex items-center gap-2">
                  {isGuest ? (
                    <span className="flex items-center gap-2">
                      Guest
                      <Badge variant="secondary" className="text-xs">
                        Guest
                      </Badge>
                    </span>
                  ) : (
                    t("header.welcomeBack", { name: userName })
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {isGuest ? (
                  <DropdownMenuItem
                    onClick={() => {
                      playTap();
                      onGuestLogin?.();
                    }}
                    data-ocid="header.dropdown_sign_in"
                  >
                    <LogIn className="h-4 w-4" />
                    Sign in & save progress
                  </DropdownMenuItem>
                ) : (
                  <>
                    <DropdownMenuItem
                      onClick={() => {
                        playTap();
                        setEditNameDialogOpen(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                      {t("header.editName")}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={handleLogout}
                      data-ocid="header.logout_button"
                    >
                      <LogOut className="h-4 w-4" />
                      {t("header.logout")}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {!isGuest && (
        <EditNameDialog
          open={editNameDialogOpen}
          onOpenChange={setEditNameDialogOpen}
          currentName={userName}
        />
      )}
    </>
  );
}
