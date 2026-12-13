import { Slot } from '@radix-ui/react-slot'
import { cn } from '../../lib/utils'
export function Button({ asChild, className, variant = 'primary', ...props }) {
  const Component = asChild ? Slot : 'button'
  return (
    <Component
      className={cn(
        'button',
        variant === 'secondary' && 'button-secondary',
        className,
      )}
      {...props}
    />
  )
}
