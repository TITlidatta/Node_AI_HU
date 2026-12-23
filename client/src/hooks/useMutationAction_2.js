/**
 * @layer hook
 * @module useMutationAction
 * Runs an RTK Query mutation and shows a success toast. Failures are already toasted by the
 * base query; the error (with fieldErrors) is re-thrown so useForm can map it onto fields.
 */
import { useCallback } from 'react';
import { toastService } from '../services/toastService_4';

export function useMutationAction(trigger, successMessage) {
  return useCallback(
    async (arg) => {
      const result = await trigger(arg).unwrap();
      if (successMessage) toastService.success(typeof successMessage === 'function' ? successMessage(result) : successMessage);
      return result;
    },
    [trigger, successMessage]
  );
}
