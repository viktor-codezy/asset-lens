"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { getCurrentUser, logout } from "@/lib/api";

export function UserMenu() {
  const isLoginPage = usePathname() === "/login";
  const queryClient = useQueryClient();
  const { data: user } = useQuery({
    queryKey: ["user"],
    queryFn: getCurrentUser,
    enabled: !isLoginPage,
    staleTime: Infinity,
  });
  const signOut = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
      // A full page load also drops any unsaved result kept in memory.
      window.location.assign("/login");
    },
  });

  if (isLoginPage || !user) return null;
  return (
    <div className="flex min-w-0 items-center gap-4">
      <span className="hidden truncate text-[15px] text-muted sm:block">{user.email}</span>
      <button type="button" className="button" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
        {signOut.error ? "Try again" : "Sign out"}
      </button>
    </div>
  );
}
