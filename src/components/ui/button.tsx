import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent text-sm font-medium whitespace-nowrap transition-colors select-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:text-xs disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-pressed:border-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground aria-pressed:font-semibold [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/88",
        outline: "border-input bg-card text-foreground hover:bg-muted",
        ghost: "bg-transparent text-foreground hover:bg-muted",
        sunk: "bg-raised text-foreground hover:bg-foreground/15",
        danger: "border-input bg-card text-destructive hover:bg-destructive/8",
        destructive: "bg-destructive text-destructive-foreground hover:underline",
      },
      size: {
        default: "h-11 px-3 lg:h-8 has-[>svg]:px-2.5",
        sm: "h-11 px-3 lg:h-7 lg:px-2.5",
        xs: "h-11 px-2.5 lg:h-6 lg:px-2 [&_svg:not([class*='size-'])]:size-3.5",
        icon: "size-11 lg:size-8",
        "icon-sm": "size-11 lg:size-7",
        "icon-xs": "size-11 lg:size-6 [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
)

export function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}
