import { Check } from 'lucide-react';
import './Form.css';

/* Checkbox chips (many) or radio cards (one), built on real inputs */
export default function Choices({ legend, hint, error, options, value, onChange, multiple = false, variant = 'chip', name }) {
  const selected = multiple ? value : [value];
  const toggle = (id) => {
    if (!multiple) return onChange(id);
    onChange(value.includes(id) ? value.filter(v => v !== id) : [...value, id]);
  };
  return (
    <fieldset className={`su-choices ${error ? 'su-choices--error' : ''}`}>
      <legend className="su-field__label">{legend}</legend>
      {hint && <p className="su-field__hint su-choices__hint">{hint}</p>}
      <div className={`su-choices__list su-choices__list--${variant}`}>
        {options.map(o => (
          <label key={o.id} className={`su-${variant} ${selected.includes(o.id) ? 'is-on' : ''}`}>
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={name}
              value={o.id}
              checked={selected.includes(o.id)}
              onChange={() => toggle(o.id)}
            />
            {o.emoji && <span className={`su-${variant}__emoji`} aria-hidden="true">{o.emoji}</span>}
            <span className={`su-${variant}__text`}>
              <span className={`su-${variant}__label`}>{o.label}</span>
              {o.hint && variant === 'card' && <span className={`su-${variant}__hint`}>{o.hint}</span>}
            </span>
            {multiple && <Check className={`su-${variant}__tick`} size={14} strokeWidth={3} aria-hidden="true" />}
          </label>
        ))}
      </div>
      {error && <p className="su-field__error" role="alert">{error}</p>}
    </fieldset>
  );
}
