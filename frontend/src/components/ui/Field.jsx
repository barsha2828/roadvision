import { forwardRef, useId } from 'react';
import { ChevronDown } from 'lucide-react';

function Wrapper({ id, label, hideLabel, optional, hint, error, className = '', children }) {
  return (
    <div className={`field ${error ? 'has-error' : ''} ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'field-label'}>
        {label}
        {optional && <span className="field-optional"> (optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-note`} className="field-error">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-note`} className="field-hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

function useFieldProps({ id, hint, error }) {
  const generated = useId();
  const fieldId = id || generated;
  return {
    id: fieldId,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': hint || error ? `${fieldId}-note` : undefined,
  };
}

export const TextField = forwardRef(function TextField(
  { label, hideLabel, optional, hint, error, icon: Icon, className, multiline, trailing, ...rest },
  ref
) {
  const props = useFieldProps({ id: rest.id, hint, error });
  const Control = multiline ? 'textarea' : 'input';
  return (
    <Wrapper {...{ label, hideLabel, optional, hint, error, className }} id={props.id}>
      <div className="control-wrap">
        {Icon && <Icon className="control-icon" size={20} aria-hidden="true" />}
        <Control ref={ref} className={`control ${Icon ? 'with-icon' : ''} ${trailing ? 'with-trailing' : ''}`} {...rest} {...props} />
        {trailing && <div className="control-trailing">{trailing}</div>}
      </div>
    </Wrapper>
  );
});

export function SelectField({ label, hideLabel, hint, error, className, children, ...rest }) {
  const props = useFieldProps({ id: rest.id, hint, error });
  return (
    <Wrapper {...{ label, hideLabel, hint, error, className }} id={props.id}>
      <div className="control-wrap">
        <select className="control control-select" {...rest} {...props}>
          {children}
        </select>
        <ChevronDown className="control-chevron" size={20} aria-hidden="true" />
      </div>
    </Wrapper>
  );
}

export function Switch({ label, checked, onChange }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch-track" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}
