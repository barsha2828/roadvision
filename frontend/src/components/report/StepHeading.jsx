import { forwardRef } from 'react';

/** Receives focus when the step changes, which also announces it to screen readers. */
const StepHeading = forwardRef(function StepHeading({ title, children }, ref) {
  return (
    <div className="step-heading">
      <h2 ref={ref} tabIndex={-1}>
        {title}
      </h2>
      {children && <p className="muted">{children}</p>}
    </div>
  );
});

export default StepHeading;
