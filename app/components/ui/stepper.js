// Stepper (SC-25 five steps, SC-02). Each step is done, current or todo; stateLabels are read before the step
// name, so the state is not told by colour alone.
import styles from './stepper.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ steps: {label: string, state: 'done'|'current'|'todo'}[], label: string,
 *           stateLabels: {done: string, current: string, todo: string}, className?: string }} props
 */
export default function Stepper({ steps, label, stateLabels, className }) {
  return (
    <ol aria-label={label} className={cx(styles.stepper, className)}>
      {steps.map((step, i) => (
        <li key={step.label} className={cx(styles.step, styles[step.state])} aria-current={step.state === 'current' ? 'step' : undefined}>
          <span className={styles.marker} aria-hidden="true">{step.state === 'done' ? <Icon name="check" size="small" /> : i + 1}</span>
          <span className={styles.text}>
            <span className="visually-hidden">{stateLabels[step.state]}: </span>
            {step.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
