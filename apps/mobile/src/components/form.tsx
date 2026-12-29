import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_RULES } from '@sportex/shared';
import { Input, InputProps, T, tr } from '@sportex/ui';
import React from 'react';
import { Control, Controller, DefaultValues, FieldValues, Path, useForm } from 'react-hook-form';
import { View } from 'react-native';
import type { ZodType } from 'zod';
import { DateField } from './date-field';

/** A form checked with the same rules as the server. */
export function useZodForm<I extends FieldValues, O extends FieldValues>(schema: ZodType<O, I>, defaultValues: DefaultValues<I>) {
  return useForm<I, unknown, O>({ resolver: zodResolver(schema), defaultValues, mode: 'onTouched' });
}

type FieldProps<I extends FieldValues, O extends FieldValues> = { control: Control<I, unknown, O>; name: Path<I> };

export function Field<I extends FieldValues, O extends FieldValues>({ control, name, error, ...input }: FieldProps<I, O> & InputProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Input
          testID={name}
          {...input}
          value={(field.value as string | undefined) ?? ''}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={error ?? (fieldState.error?.message ? tr(fieldState.error.message) : null)}
        />
      )}
    />
  );
}

export function FormDate<I extends FieldValues, O extends FieldValues>({ control, name, ...date }: FieldProps<I, O> & Omit<React.ComponentProps<typeof DateField>, 'value' | 'onChange' | 'error'>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <DateField {...date} value={(field.value as string | undefined) ?? ''} onChange={field.onChange} error={fieldState.error ? tr('Select a date') : null} />
      )}
    />
  );
}

export function PasswordRules({ value }: { value: string }) {
  return (
    <View style={{ gap: 4 }}>
      <T v="12S">{tr('Your password must include:')}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 }}>
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(value);
          return (
            <T key={rule.label} v="12M" c={ok ? 'green' : 'steel'} style={{ width: '50%', paddingEnd: 8 }}>
              {`${ok ? '✓' : '○'}  ${tr(rule.label)}`}
            </T>
          );
        })}
      </View>
    </View>
  );
}
