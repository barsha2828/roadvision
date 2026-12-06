import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';

/** variant: primary (one per screen) | secondary | quiet | danger | danger-solid */
const Button = forwardRef(function Button(
  { to, variant = 'secondary', size = 'md', icon: Icon, iconAfter: IconAfter, loading = false, block = false, className = '', children, disabled, type = 'button', ...rest },
  ref
) {
  const classes = ['btn', `btn-${variant}`, size !== 'md' && `btn-${size}`, block && 'btn-block', !children && 'btn-icon', className]
    .filter(Boolean)
    .join(' ');
  const content = (
    <>
      {loading ? <LoaderCircle className="spin" size={20} aria-hidden="true" /> : Icon && <Icon size={20} aria-hidden="true" />}
      {children && <span>{children}</span>}
      {IconAfter && !loading && <IconAfter size={20} aria-hidden="true" />}
    </>
  );

  if (to) {
    return (
      <Link ref={ref} to={to} className={classes} {...rest}>
        {content}
      </Link>
    );
  }

  return (
    <button ref={ref} type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {content}
    </button>
  );
});

export default Button;
