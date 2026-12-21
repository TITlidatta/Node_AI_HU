import { useGetTagsQuery } from '../api/tagsApi';

/** Multi-select of tags as toggle chips (bonus). `value` is an array of tag ids. */
export default function TagPicker({ value, onChange, disabled = false }) {
  const { data: tags = [], isLoading, isError } = useGetTagsQuery();

  if (isLoading) return <p className="field-hint">Loading tags...</p>;
  if (isError) return <p className="field-error">Could not load tags.</p>;
  if (tags.length === 0) return <p className="field-hint">No tags defined yet.</p>;

  const toggle = (id) => onChange(value.includes(id) ? value.filter((t) => t !== id) : [...value, id]);

  return (
    <div className="tag-picker" role="group" aria-label="Tags">
      {tags.map((tag) => {
        const selected = value.includes(tag._id);
        return (
          <button
            key={tag._id}
            type="button"
            className={`tag-chip tag-toggle${selected ? ' selected' : ''}`}
            style={{ '--tag-color': tag.color || '#6b7280' }}
            aria-pressed={selected}
            onClick={() => toggle(tag._id)}
            disabled={disabled}
          >
            {selected ? '✓ ' : ''}
            {tag.name}
          </button>
        );
      })}
    </div>
  );
}
