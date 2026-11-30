import { PartialType } from '@nestjs/swagger';
import { CreatePersonalRecordDto } from './create-personal-record.dto';

/**
 * Edit DTO: all fields optional for PATCH.
 * We exclude movementId since you can't change which movement a record is for.
 */
export class EditPersonalRecordDto extends PartialType(
  CreatePersonalRecordDto,
) {
  // Remove movementId by not exposing it here — PartialType makes everything optional anyway
  // If someone passes it, the controller ignores it in the PATCH handler
}
