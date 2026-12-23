/**
 * @layer hook
 * @module useForm
 * @spec 1.3 / 5.4 Inline validation: errors on blur and on submit, submit disabled until valid,
 *       server-side field errors shown against the matching fields.
 */
import { useCallback, useMemo, useState } from 'react';

/**
 * @param {{ initialValues: object, validate: (v:object)=>Record<string,string>, onSubmit: (v:object)=>Promise<any>|any }} opts
 */
export function useForm({ initialValues, validate, onSubmit }) {
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const clientErrors = useMemo(() => validate(values), [validate, values]);
  const isValid = Object.keys(clientErrors).length === 0;

  const errorFor = useCallback(
    (name) => serverErrors[name] || ((touched[name] || submitted) && clientErrors[name]) || undefined,
    [serverErrors, touched, submitted, clientErrors]
  );

  const setValue = useCallback((name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setServerErrors((prev) => {
      if (!prev[name]) return prev;
      const { [name]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const handleChange = useCallback(
    (e) => {
      const { name, type, checked, value } = e.target;
      setValue(name, type === 'checkbox' ? checked : value);
    },
    [setValue]
  );

  const handleBlur = useCallback((e) => {
    const { name } = e.target;
    setTouched((prev) => (prev[name] ? prev : { ...prev, [name]: true }));
  }, []);

  const handleSubmit = useCallback(
    async (e) => {
      if (e && e.preventDefault) e.preventDefault();
      setSubmitted(true);
      if (!isValid || submitting) return undefined;
      setSubmitting(true);
      try {
        return await onSubmit(values);
      } catch (err) {
        if (err && err.fieldErrors) setServerErrors(err.fieldErrors);
        return undefined;
      } finally {
        setSubmitting(false);
      }
    },
    [isValid, submitting, onSubmit, values]
  );

  const reset = useCallback((next = initialValues) => {
    setValues(next);
    setTouched({});
    setServerErrors({});
    setSubmitted(false);
  }, [initialValues]);

  /** Spread onto an input: value, onChange, onBlur, name, invalid */
  const field = useCallback(
    (name) => ({ name, value: values[name] ?? '', onChange: handleChange, onBlur: handleBlur, invalid: Boolean(errorFor(name)) }),
    [values, handleChange, handleBlur, errorFor]
  );

  return { values, setValues, setValue, errors: clientErrors, errorFor, touched, isValid, submitting, submitted, handleChange, handleBlur, handleSubmit, reset, field, setServerErrors };
}
