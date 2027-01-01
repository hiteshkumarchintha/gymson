import { TextField, type TextFieldProps } from '@/components/text-field';

export function NumberField(props: Omit<TextFieldProps, 'mono' | 'inputMode'>) {
  return <TextField {...props} mono inputMode="decimal" />;
}
