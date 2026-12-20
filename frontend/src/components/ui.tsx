import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { LoaderCircle, Soup } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ComponentProps, ReactNode } from 'react'
const variants = cva('btn', {
  variants: {
    variant: { primary: 'primary', outline: 'outline-btn', plain: 'plain' },
    size: { default: '', sm: 'small', icon: 'icon' },
  },
  defaultVariants: { variant: 'primary', size: 'default' },
})
export function Button({
  asChild,
  variant,
  size,
  className,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof variants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : 'button'
  return <Component className={variants({ variant, size, className })} {...props} />
}
export function Loading() {
  return (
    <div role="status" className="empty">
      <LoaderCircle className="animate-spin" />
      Opening your cookbook…
    </div>
  )
}
export function Empty({
  title,
  children,
  retry,
}: {
  title: string
  children: ReactNode
  retry?: () => void
}) {
  return (
    <div className="wrap empty">
      <Soup size={52} strokeWidth={1.35} />
      <h1>{title}</h1>
      <div role="alert">{children}</div>
      <div className="flex gap-3 flex-wrap justify-center">
        {retry && <Button onClick={retry}>Try again</Button>}
        <Button asChild variant="outline">
          <Link to="/upload">Upload a video</Link>
        </Button>
        <Button asChild variant="plain">
          <Link to="/">Back home</Link>
        </Button>
      </div>
    </div>
  )
}
