import { Link as RouterLink, type LinkProps } from "react-router-dom"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const linkVariants = cva("text-sm", {
  variants: {
    variant: {
      subtle: "text-gray-900 hover:underline dark:text-gray-100",
      nav: "font-medium text-gray-700 hover:text-gray-900 dark:text-gray-300 dark:hover:text-gray-100",
      navActive: "font-medium text-gray-900 dark:text-gray-100",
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
