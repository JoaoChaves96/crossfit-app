import { CreatePersonalRecordDto } from '../../api/personal-record/dto/create-personal-record.dto';

export class CreatePersonalRecordCommand {
  constructor(
    public readonly userId: string,
    public readonly data: CreatePersonalRecordDto,
  ) {}
}
