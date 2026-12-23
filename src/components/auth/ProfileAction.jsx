import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

export const profileActionClass = "flex w-full min-h-10 items-center gap-2 rounded-sm px-3 py-1.5 text-left text-[13px] text-foreground cursor-pointer hover:bg-muted focus:bg-muted focus:text-foreground";

export function ProfileAction({ menu, icon: Icon, children, ...props }) {
  const content = (
    <>
      <Icon size={16} aria-hidden="true" className="shrink-0 text-muted-foreground" />
      <span>{children}</span>
    </>
  );
  return menu ? (
    <DropdownMenuItem {...props} className={profileActionClass} onSelect={(event) => event.preventDefault()}>
      {content}
    </DropdownMenuItem>
  ) : (
    <button type="button" {...props} className={profileActionClass}>{content}</button>
  );
}
