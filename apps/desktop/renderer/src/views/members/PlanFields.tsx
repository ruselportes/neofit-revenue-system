import { formatPeso } from '../../format';
import { CATEGORIES, PERIODS, TREADMILL, type PlanChoice } from '../../plan';

/** The three choices that make up a plan: category, period and treadmill. */
export function PlanPicker({ value, onChange }: { value: PlanChoice; onChange: (p: PlanChoice) => void }) {
  return (
    <div className="grid-3">
      <label className="field">
        <span>Category</span>
        <select className="input" value={value.category} onChange={(e) => onChange({ ...value, category: e.target.value as PlanChoice['category'] })}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label className="field">
        <span>Period</span>
        <select className="input" value={value.period} onChange={(e) => onChange({ ...value, period: e.target.value as PlanChoice['period'] })}>
          {PERIODS.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label className="field">
        <span>Treadmill</span>
        <select className="input" value={value.treadmill} onChange={(e) => onChange({ ...value, treadmill: e.target.value as PlanChoice['treadmill'] })}>
          {TREADMILL.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
    </div>
  );
}

/**
 * The amount the member paid. The plan's official rate is shown as the placeholder: leaving the box empty
 * records that rate. `price` is undefined when the rates have no row for the plan.
 */
export function AmountPaidField({ amount, price, onChange }: { amount: string; price: number | undefined; onChange: (amount: string) => void }) {
  const placeholder = price !== undefined ? String(price) : '';
  const hint = price !== undefined ? `Rate for this plan: ${formatPeso(price)}. Leave empty to use it.` : 'No rate found for this plan.';
  return (
    <label className="field">
      <span>Amount paid</span>
      <input className="input" type="number" min={1} step="1" value={amount} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      <span className="hint">{hint}</span>
    </label>
  );
}
