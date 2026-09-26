import { registerDecorator, ValidationOptions } from 'class-validator';
import { isValidTimeZone } from '../../domain/shared/zoned-time';

/**
 * Rejects anything `Intl` does not recognise as an IANA zone name.
 *
 * Validated at the boundary rather than trusted: a single typo'd zone stored on
 * a gym poisons every class-start resolution for that gym, and the failure
 * surfaces on some later class creation rather than on the request that caused
 * it.
 */
export function IsIanaTimeZone(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return function (object: object, propertyName: string | symbol): void {
    registerDecorator({
      name: 'isIanaTimeZone',
      target: object.constructor,
      propertyName: propertyName as string,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && isValidTimeZone(value);
        },
        defaultMessage(): string {
          return '$property must be a valid IANA time zone name, e.g. Europe/Lisbon';
        },
      },
    });
  };
}
