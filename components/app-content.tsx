import { cn } from "@/lib/utils";

export function AppContent({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-full flex-1 flex-col pb-20 md:pb-0 lg:max-w-7xl",
        className
      )}
    >
      {children}
    </div>
  );
}
