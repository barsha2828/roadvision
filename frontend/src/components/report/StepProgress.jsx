import { Check } from 'lucide-react';

export const STEPS = ['Photo', 'Result', 'Location', 'Done'];

export default function StepProgress({ step }) {
  return (
    <ol className="steps" aria-label={`Step ${step} of ${STEPS.length}: ${STEPS[step - 1]}`}>
      {STEPS.map((label, index) => {
        const number = index + 1;
        const state = number < step || step === STEPS.length ? 'done' : number === step ? 'current' : 'todo';
        return (
          <li key={label} className={`step is-${state}`} aria-current={number === step ? 'step' : undefined}>
            <span className="step-number">{state === 'done' ? <Check size={16} aria-hidden="true" /> : number}</span>
            <span className="step-label">{label}</span>
            {state === 'done' && <span className="sr-only">(complete)</span>}
          </li>
        );
      })}
    </ol>
  );
}
