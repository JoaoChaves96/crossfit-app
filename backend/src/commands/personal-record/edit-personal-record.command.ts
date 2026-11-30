import { EditPersonalRecordDto } from '../../api/personal-record/dto/edit-personal-record.dto';

export class EditPersonalRecordCommand {
  constructor(
    public readonly userId: string,
    public readonly recordId: string,
    public readonly data: EditPersonalRecordDto,
  ) {}
}
