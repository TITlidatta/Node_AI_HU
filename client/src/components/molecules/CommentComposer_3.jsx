/**
 * @atomic molecule
 * @component CommentComposer
 * @spec Reject / send-back dialogs (pages 27–28): textarea with 500-char counter, quick-reply chips that
 *       fill the comment ("Dates clash with release", "Needs the bill", "Check with HR"), required state
 * @composedOf atoms/Textarea, molecules/FormField
 */
import { Textarea } from '../atoms/Input_1';
import { FormField } from './FormField_1';
import { QUICK_REPLIES } from '../../utils/constants_1';

/** @param {{ value: string, onChange: (v:string)=>void, label?: string, required?: boolean, error?: string, placeholder?: string, quickReplies?: string[], autoFocus?: boolean }} props */
export function CommentComposer({ value, onChange, label = 'Comment', required = false, error, placeholder = 'Add a note for the requester', quickReplies = QUICK_REPLIES, autoFocus, onBlur }) {
  return (
    <div className="composer" data-atomic="molecule" data-component="CommentComposer">
      <FormField label={label} required={required} optional={!required} error={error}>
        <Textarea value={value} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} maxLength={500} rows={4} placeholder={placeholder} autoFocus={autoFocus} />
      </FormField>
      {quickReplies.length > 0 && (
        <div className="composer__chips" aria-label="Quick replies">
          {quickReplies.map((q) => (
            <button key={q} type="button" className="composer__chip" onClick={() => onChange(value ? `${value.trim()} ${q}` : q)}>{q}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export default CommentComposer;
