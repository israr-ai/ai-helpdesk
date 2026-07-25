import { Link as RouterLink, type LinkProps } from "react-router-dom"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const linkVariants = cva("text-sm transition-colors", {
  variants: {
    variant: {
      subtle: "text-foreground hover:underline",
      nav: "font-medium text-muted-foreground hover:text-foreground",
      navActive: "font-medium text-signal-ai",
      accent: "font-medium text-primary hover:underline",
    },
  },
  defaultVariants: {
    variant: "subtle",
  },
})

function Link({
  className,
  variant,
  ...props
}: LinkProps & VariantProps<typeof linkVariants>) {
  return (
    <RouterLink
      data-slot="link"
      className={cn(linkVariants({ variant, className }))}
      {...props}
    />
  )
}

export { Link, linkVariants }
