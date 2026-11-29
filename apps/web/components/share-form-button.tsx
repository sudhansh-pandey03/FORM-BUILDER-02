"use client";

import { toast } from "sonner";
import { ExternalLinkIcon, Link2Icon, MailIcon, Share2Icon } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { getFormLink } from "~/lib/form-helpers";

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.87 9.87 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.45 9.9-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 1.67c2.2 0 4.26.86 5.82 2.42a8.2 8.2 0 0 1 2.41 5.82c0 4.54-3.7 8.24-8.24 8.24a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.18 8.18 0 0 1-1.25-4.38c0-4.54 3.7-8.24 8.24-8.24Zm-4.56 4.7c-.16 0-.43.06-.65.31-.22.25-.86.84-.86 2.04 0 1.2.88 2.36 1 2.52.13.16 1.72 2.7 4.24 3.68 2.09.82 2.52.65 2.97.61.45-.04 1.44-.59 1.65-1.16.2-.57.2-1.06.14-1.16-.06-.1-.23-.16-.48-.28-.25-.13-1.44-.71-1.67-.79-.22-.08-.38-.13-.55.13-.16.25-.63.79-.77.95-.14.16-.28.18-.53.06-.25-.13-1.06-.39-2.02-1.24-.75-.66-1.25-1.48-1.4-1.73-.14-.25-.02-.38.11-.51.11-.11.25-.28.38-.42.13-.14.17-.25.25-.41.08-.16.04-.31-.02-.44-.06-.13-.55-1.36-.76-1.85-.2-.48-.4-.42-.55-.42h-.47Z" />
    </svg>
  );
}

export async function copyFormLink(formId: string) {
  try {
    await navigator.clipboard.writeText(getFormLink(formId));
    toast.success("Link copied — share it with anyone to collect responses");
  } catch {
    toast.error("Couldn't copy the link. Please copy it from the address bar of the form.");
  }
}

/** Copy link / WhatsApp / email / open — everything needed to send a form out. */
export function ShareFormButton({
  formId,
  title,
  variant = "outline",
  size = "sm",
  label = "Share",
}: {
  formId: string;
  title: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  label?: string | null;
}) {
  const shareText = `Please fill out this form: ${title}`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} size={size}>
          <Share2Icon className="size-4" />
          {label ? <span>{label}</span> : <span className="sr-only">Share {title}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
          Anyone with the link can respond
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => copyFormLink(formId)}>
          <Link2Icon />
          Copy link
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() =>
            window.open(
              `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${getFormLink(formId)}`)}`,
              "_blank",
              "noopener,noreferrer",
            )
          }
        >
          <WhatsAppIcon className="size-4 text-[#25D366]" />
          Share on WhatsApp
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            window.location.href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${shareText}\n\n${getFormLink(formId)}`)}`;
          }}
        >
          <MailIcon />
          Share by email
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href={`/form/${formId}`} target="_blank" rel="noopener noreferrer">
            <ExternalLinkIcon />
            Open form
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
